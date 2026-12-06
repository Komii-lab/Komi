"use client";

import { TicketData, StoreTicketSettings, getStoreTicketSettings, printThermalTicket } from "./ticket-printer";
import { Capacitor } from "@capacitor/core";
import { BleClient } from "@capacitor-community/bluetooth-le";

/**
 * Módulo para impresión directa ESC/POS mediante:
 * 1. Capacitor Native BLE (para app nativa Android / iOS compilada)
 * 2. Web Bluetooth API (para Google Chrome en celulares y tablets)
 * 3. Web Serial / USB API (para laptops y computadoras conectadas por cable USB)
 * 4. Fallback a Impresión del Sistema (iframe térmico 80mm sin popups)
 */

// Referencias en memoria para dispositivos conectados
let activeBluetoothDevice: any = null;
let activeBluetoothCharacteristic: any = null;
let activeSerialPort: any = null;

// Referencias nativas para Capacitor BLE
let activeCapacitorDeviceId: string | null = null;
let activeCapacitorDeviceName: string = "Tiquetera Bluetooth";
let activeCapacitorService: string | null = null;
let activeCapacitorChar: string | null = null;
let activeCapacitorUseWriteWithResponse = false;

export function isBluetoothSupported(): boolean {
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    return true;
  }
  return typeof navigator !== "undefined" && "bluetooth" in navigator;
}

export function isUsbSerialSupported(): boolean {
  return typeof navigator !== "undefined" && "serial" in navigator;
}

export function getPrinterConnectionStatus(): {
  hasBluetooth: boolean;
  hasUsb: boolean;
  activeType: "bluetooth" | "usb" | "none";
  deviceName?: string;
} {
  if (typeof window !== "undefined" && Capacitor.isNativePlatform() && activeCapacitorDeviceId && activeCapacitorChar) {
    return {
      hasBluetooth: true,
      hasUsb: false,
      activeType: "bluetooth",
      deviceName: activeCapacitorDeviceName,
    };
  }
  if (activeBluetoothCharacteristic) {
    return {
      hasBluetooth: true,
      hasUsb: false,
      activeType: "bluetooth",
      deviceName: activeBluetoothDevice?.name || "Tiquetera Bluetooth",
    };
  }
  if (activeSerialPort) {
    return {
      hasBluetooth: false,
      hasUsb: true,
      activeType: "usb",
      deviceName: "Tiquetera USB / Serial",
    };
  }
  return {
    hasBluetooth: false,
    hasUsb: false,
    activeType: "none",
  };
}

/**
 * Codifica una cadena de texto en bytes compatibles con impresoras térmicas ESC/POS (CP437 o ISO-8859-1)
 */
function encodeText(text: string): Uint8Array {
  const clean = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Limpiar tildes incompatibles con impresoras antiguas
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");

  const bytes = new Uint8Array(clean.length);
  for (let i = 0; i < clean.length; i++) {
    bytes[i] = clean.charCodeAt(i) & 0xff;
  }
  return bytes;
}

/**
 * Concatena múltiples Uint8Array en uno solo
 */
function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const totalLength = arrays.reduce((acc, curr) => acc + curr.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const arr of arrays) {
    result.set(arr, offset);
    offset += arr.length;
  }
  return result;
}

/**
 * Construye el payload binario ESC/POS para la tiquetera de 80mm/58mm
 */
export function buildEscPosTicket(
  data: TicketData,
  storeSettingsInput?: Partial<StoreTicketSettings>
): Uint8Array {
  const st = { ...getStoreTicketSettings(), ...storeSettingsInput };
  const commands: Uint8Array[] = [];

  // Comandos de control ESC/POS
  const ESC = 0x1b;
  const GS = 0x1d;

  const CMD_INIT = new Uint8Array([ESC, 0x40]); // Resetear impresora
  const CMD_ALIGN_LEFT = new Uint8Array([ESC, 0x61, 0x00]);
  const CMD_ALIGN_CENTER = new Uint8Array([ESC, 0x61, 0x01]);
  const CMD_ALIGN_RIGHT = new Uint8Array([ESC, 0x61, 0x02]);

  const CMD_BOLD_ON = new Uint8Array([ESC, 0x45, 0x01]);
  const CMD_BOLD_OFF = new Uint8Array([ESC, 0x45, 0x00]);

  const CMD_DOUBLE_ON = new Uint8Array([GS, 0x21, 0x11]);
  const CMD_DOUBLE_OFF = new Uint8Array([GS, 0x21, 0x00]);

  const CMD_FEED_3 = new Uint8Array([ESC, 0x64, 0x03]); // Alimentar 3 líneas
  const CMD_CUT = new Uint8Array([GS, 0x56, 0x00]); // Cortar papel

  const LF = new Uint8Array([0x0a]); // Salto de línea

  const addLine = (text: string = "") => {
    commands.push(encodeText(text), LF);
  };

  const divider = "------------------------------------------";

  // Iniciar
  commands.push(CMD_INIT);

  // 1. Cabecera (Centrado)
  commands.push(CMD_ALIGN_CENTER);
  if (st.welcomeSlogan) {
    addLine(st.welcomeSlogan);
  }
  commands.push(CMD_BOLD_ON, CMD_DOUBLE_ON);
  addLine((st.nombreComercial || data.restaurantName || "MI RESTAURANTE").toUpperCase());
  commands.push(CMD_DOUBLE_OFF, CMD_BOLD_OFF);

  if (st.ruc) {
    addLine(`RUC: ${st.ruc}`);
  }
  if (st.direccion) {
    addLine(st.direccion);
  }
  if (st.telefono) {
    addLine(`Telf. ${st.telefono}`);
  }
  if (st.email) {
    addLine(`E-mail: ${st.email}`);
  }

  // Divisor
  addLine(divider);

  // 2. Título de Documento y Correlativo
  const docTitle = (data.docType || "NOTA DE PEDIDO").toUpperCase();
  const orderIdShort = (data.orderId || "").replace(/^ord_/, "").slice(-8).toUpperCase();
  const serieCorrelativo = `#${orderIdShort || "717932"}`;

  commands.push(CMD_BOLD_ON);
  addLine(docTitle);
  commands.push(CMD_DOUBLE_ON);
  addLine(serieCorrelativo);
  commands.push(CMD_DOUBLE_OFF, CMD_BOLD_OFF);

  addLine(divider);

  // 3. Metadatos (Alineado izquierda)
  commands.push(CMD_ALIGN_LEFT);
  const dateObj = data.createdAt ? new Date(data.createdAt) : new Date();
  const dateStr = dateObj.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const timeStr = dateObj.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  addLine(`Fecha: ${dateStr} ${timeStr}`);
  addLine(`Cliente: ${(data.customerName || "CLIENTE VARIOS").toUpperCase()}`);
  addLine(`Forma de pago: ${(data.paymentMethod || "EFECTIVO").toUpperCase()}`);

  addLine(divider);

  // 4. Tabla de Artículos
  // Encabezado: SKU         CANT      PRECIO     TOTAL
  commands.push(CMD_BOLD_ON);
  addLine("SKU         CANT      PRECIO     TOTAL");
  commands.push(CMD_BOLD_OFF);

  data.items.forEach((it: any, idx: number) => {
    const sku = (it.sku || `ITEM-00${idx + 1}`).slice(0, 10).padEnd(11, " ");
    const cant = `${it.quantity} UNIDAD`.padEnd(10, " ");
    const precio = Number(it.price).toFixed(2).padStart(7, " ");
    const totalLine = (it.price * it.quantity).toFixed(2).padStart(8, " ");

    addLine(`${sku}${cant}${precio}${totalLine}`);
    addLine(`  ${it.title}`);
  });

  addLine(divider);

  // 5. Totales
  commands.push(CMD_ALIGN_RIGHT);
  const totalNum = Number(data.total) || 0;
  addLine(`Subtotal: S/ ${totalNum.toFixed(2)}`);

  commands.push(CMD_BOLD_ON);
  addLine(`Total a pagar: S/ ${totalNum.toFixed(2)}`);
  commands.push(CMD_BOLD_OFF);

  if (data.cashReceived && data.cashReceived > 0) {
    addLine(`Efectivo recibido: S/ ${Number(data.cashReceived).toFixed(2)}`);
    if (data.vuelto && data.vuelto > 0) {
      addLine(`Vuelto: S/ ${Number(data.vuelto).toFixed(2)}`);
    }
  }

  addLine(divider);

  // 6. Leyendas de Pie de Página
  commands.push(CMD_ALIGN_CENTER);
  addLine("NOTA: ESTE DOCUMENTO NO CONSTITUYE COMPROBANTE FISCAL");
  addLine("VALIDO COMO CONSTANCIA DE PEDIDO INTERNO");
  addLine("");
  commands.push(CMD_BOLD_ON);
  addLine("Gracias por TU VISITA!");
  addLine("!!GRACIAS POR SU COMPRA!!");
  commands.push(CMD_BOLD_OFF);

  addLine(divider);

  // Corte y avance final
  commands.push(CMD_FEED_3);
  commands.push(CMD_CUT);

  return concatBytes(...commands);
}

/**
 * Conecta con una tiquetera térmica por Bluetooth (Dual: Capacitor Nativo vs Web Bluetooth)
 */
export async function connectBluetoothPrinter(): Promise<{ success: boolean; deviceName: string; error?: string }> {
  if (!isBluetoothSupported()) {
    return { success: false, deviceName: "", error: "Bluetooth no compatible en este navegador o sistema operativo." };
  }

  // 1. MODO NATIVO CAPACITOR (Android / iOS)
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    try {
      await BleClient.initialize();
      const device = await BleClient.requestDevice({
        optionalServices: [
          "000018f0-0000-1000-8000-00805f9b34fb",
          "0000e0ff-0000-1000-8000-00805f9b34fb",
          "49535343-fe7d-4ae5-8fa9-9fafd205e455",
          "0000ffe0-0000-1000-8000-00805f9b34fb",
        ],
      });

      activeCapacitorDeviceId = device.deviceId;
      activeCapacitorDeviceName = device.name || "Tiquetera Bluetooth";

      await BleClient.connect(device.deviceId, (disconnectedDeviceId) => {
        console.warn(`[Capacitor BLE] Tiquetera desconectada: ${disconnectedDeviceId}`);
        activeCapacitorDeviceId = null;
        activeCapacitorService = null;
        activeCapacitorChar = null;
        activeCapacitorUseWriteWithResponse = false;
      });

      activeCapacitorService = null;
      activeCapacitorChar = null;
      activeCapacitorUseWriteWithResponse = false;

      let fallbackService: string | null = null;
      let fallbackChar: string | null = null;

      const services = await BleClient.getServices(device.deviceId);
      for (const service of services) {
        for (const char of service.characteristics) {
          if (char.properties.writeWithoutResponse) {
            activeCapacitorService = service.uuid;
            activeCapacitorChar = char.uuid;
            activeCapacitorUseWriteWithResponse = !char.properties.writeWithoutResponse;
            break;
          }
          if (char.properties.write && !fallbackChar) {
            fallbackService = service.uuid;
            fallbackChar = char.uuid;
          }
        }
        if (activeCapacitorChar) break;
      }

      if (!activeCapacitorChar && fallbackService && fallbackChar) {
        activeCapacitorService = fallbackService;
        activeCapacitorChar = fallbackChar;
        activeCapacitorUseWriteWithResponse = true;
      }

      if (!activeCapacitorChar || !activeCapacitorService) {
        throw new Error("No se encontró un canal escribible en la tiquetera Bluetooth conectada.");
      }

      return {
        success: true,
        deviceName: activeCapacitorDeviceName,
      };
    } catch (err: any) {
      console.error("[Capacitor BLE] Error conectando:", err);
      activeCapacitorDeviceId = null;
      activeCapacitorService = null;
      activeCapacitorChar = null;
      activeCapacitorUseWriteWithResponse = false;
      return {
        success: false,
        deviceName: "",
        error: err.message || "Conexión Bluetooth nativa cancelada o fallida.",
      };
    }
  }

  // 2. MODO WEB BLUETOOTH API (Google Chrome / PWA en Android o Desktop)
  try {
    const nav = navigator as any;
    const device = await nav.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [
        "000018f0-0000-1000-8000-00805f9b34fb",
        "0000e0ff-0000-1000-8000-00805f9b34fb",
        "49535343-fe7d-4ae5-8fa9-9fafd205e455",
        "0000ffe0-0000-1000-8000-00805f9b34fb",
        0x18f0,
        0xffe0,
      ],
    });

    const server = await device.gatt.connect();
    activeBluetoothDevice = device;

    // Buscar características escribibles en los servicios conocidos
    const services = await server.getPrimaryServices();
    for (const service of services) {
      const chars = await service.getCharacteristics();
      for (const char of chars) {
        if (char.properties.write || char.properties.writeWithoutResponse) {
          activeBluetoothCharacteristic = char;
          break;
        }
      }
      if (activeBluetoothCharacteristic) break;
    }

    if (!activeBluetoothCharacteristic) {
      throw new Error("No se encontro un canal escribible en la tiquetera Bluetooth.");
    }

    return {
      success: true,
      deviceName: device.name || "Tiquetera Bluetooth",
    };
  } catch (err: any) {
    console.error("Error al conectar Bluetooth:", err);
    return {
      success: false,
      deviceName: "",
      error: err.message || "Conexion Bluetooth cancelada o fallida.",
    };
  }
}

/**
 * Imprime un ticket directamente a través de Bluetooth (Dual: Capacitor Nativo vs Web Bluetooth)
 */
export async function printViaBluetooth(
  data: TicketData,
  storeSettings?: Partial<StoreTicketSettings>
): Promise<{ success: boolean; error?: string }> {
  // 1. MODO NATIVO CAPACITOR
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    try {
      if (!activeCapacitorDeviceId || !activeCapacitorChar || !activeCapacitorService) {
        const conn = await connectBluetoothPrinter();
        if (!conn.success || !activeCapacitorDeviceId || !activeCapacitorChar || !activeCapacitorService) {
          return { success: false, error: conn.error || "No se pudo conectar con la tiquetera Bluetooth." };
        }
      }

      const payload = buildEscPosTicket(data, storeSettings);
      const chunkSize = 180;

      for (let i = 0; i < payload.length; i += chunkSize) {
        const chunk = payload.slice(i, i + chunkSize);
        const dataView = new DataView(chunk.buffer, chunk.byteOffset, chunk.byteLength);
        if (activeCapacitorUseWriteWithResponse) {
          await BleClient.write(activeCapacitorDeviceId, activeCapacitorService, activeCapacitorChar, dataView);
        } else {
          await BleClient.writeWithoutResponse(activeCapacitorDeviceId, activeCapacitorService, activeCapacitorChar, dataView);
        }
        await new Promise((res) => setTimeout(res, 20));
      }

      return { success: true };
    } catch (err: any) {
      console.error("[Capacitor BLE] Error al imprimir:", err);
      activeCapacitorDeviceId = null;
      activeCapacitorService = null;
      activeCapacitorChar = null;
      activeCapacitorUseWriteWithResponse = false;
      return { success: false, error: err.message || "Error al transmitir a la tiquetera Bluetooth nativa." };
    }
  }

  // 2. MODO WEB BLUETOOTH API (Google Chrome)
  try {
    if (!activeBluetoothCharacteristic) {
      const conn = await connectBluetoothPrinter();
      if (!conn.success || !activeBluetoothCharacteristic) {
        return { success: false, error: conn.error || "No se pudo conectar con la tiquetera." };
      }
    }

    const payload = buildEscPosTicket(data, storeSettings);
    const chunkSize = 512;

    for (let i = 0; i < payload.length; i += chunkSize) {
      const chunk = payload.slice(i, i + chunkSize);
      if (activeBluetoothCharacteristic.writeValueWithoutResponse) {
        await activeBluetoothCharacteristic.writeValueWithoutResponse(chunk);
      } else {
        await activeBluetoothCharacteristic.writeValue(chunk);
      }
      // Pequeña pausa para no saturar el buffer de la impresora portátil
      await new Promise((res) => setTimeout(res, 25));
    }

    return { success: true };
  } catch (err: any) {
    console.error("Error al imprimir via Bluetooth:", err);
    activeBluetoothCharacteristic = null; // Resetear para reintentar reconexión en el siguiente intento
    return { success: false, error: err.message || "Error al transmitir a la tiquetera Bluetooth." };
  }
}

/**
 * Conecta con una tiquetera térmica por cable USB / Puerto Serie en PC o Laptop
 */
export async function connectUsbSerialPrinter(): Promise<{ success: boolean; error?: string }> {
  if (!isUsbSerialSupported()) {
    return { success: false, error: "El navegador no admite conexion USB/Serial directa." };
  }

  try {
    const nav = navigator as any;
    const port = await nav.serial.requestPort();
    await port.open({ baudRate: 9600 });
    activeSerialPort = port;
    return { success: true };
  } catch (err: any) {
    console.error("Error al conectar USB/Serial:", err);
    return { success: false, error: err.message || "Conexion USB cancelada o fallida." };
  }
}

/**
 * Imprime un ticket directamente a través del cable USB / Serial
 */
export async function printViaUsbSerial(
  data: TicketData,
  storeSettings?: Partial<StoreTicketSettings>
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!activeSerialPort) {
      const conn = await connectUsbSerialPrinter();
      if (!conn.success || !activeSerialPort) {
        return { success: false, error: conn.error || "No se pudo conectar a la tiquetera USB." };
      }
    }

    const payload = buildEscPosTicket(data, storeSettings);
    const writer = activeSerialPort.writable.getWriter();
    try {
      await writer.write(payload);
    } finally {
      writer.releaseLock();
    }

    return { success: true };
  } catch (err: any) {
    console.error("Error al imprimir via USB/Serial:", err);
    activeSerialPort = null;
    return { success: false, error: err.message || "Error al enviar datos por cable USB." };
  }
}

/**
 * Orquestador inteligente de impresión directa:
 * 1. Si hay una tiquetera Bluetooth conectada (Capacitor o Web), imprime vía Bluetooth.
 * 2. Si hay una tiquetera USB conectada, imprime directamente vía cable USB.
 * 3. En caso contrario, imprime mediante el motor térmico limpio del sistema (iframe invisible de 80mm).
 */
export async function smartPrintTicket(
  data: TicketData,
  storeSettings?: Partial<StoreTicketSettings>
): Promise<{ success: boolean; mode: "bluetooth" | "usb" | "system"; message: string }> {
  // 1. Intentar Bluetooth si está activo (Web Bluetooth o Capacitor BLE)
  if (activeBluetoothCharacteristic || (activeCapacitorDeviceId && activeCapacitorChar)) {
    const btResult = await printViaBluetooth(data, storeSettings);
    if (btResult.success) {
      return { success: true, mode: "bluetooth", message: "¡Ticket impreso directamente por Bluetooth!" };
    }
  }

  // 2. Intentar USB/Serial si está activo
  if (activeSerialPort) {
    const usbResult = await printViaUsbSerial(data, storeSettings);
    if (usbResult.success) {
      return { success: true, mode: "usb", message: "¡Ticket impreso directamente por cable USB!" };
    }
  }

  // 3. Fallback al controlador de impresión térmica del sistema
  printThermalTicket(data, storeSettings);
  return {
    success: true,
    mode: "system",
    message: "Enviando ticket a la impresora térmica del sistema...",
  };
}

/**
 * Desconecta la tiquetera Bluetooth activa
 */
export async function disconnectBluetoothPrinter(): Promise<void> {
  if (typeof window !== "undefined" && Capacitor.isNativePlatform() && activeCapacitorDeviceId) {
    try {
      await BleClient.disconnect(activeCapacitorDeviceId);
    } catch {}
    activeCapacitorDeviceId = null;
    activeCapacitorService = null;
    activeCapacitorChar = null;
    activeCapacitorUseWriteWithResponse = false;
  }
  if (activeBluetoothDevice && activeBluetoothDevice.gatt?.connected) {
    try {
      activeBluetoothDevice.gatt.disconnect();
    } catch {}
  }
  activeBluetoothDevice = null;
  activeBluetoothCharacteristic = null;
}

/**
 * Imprime un ticket de prueba para verificar la tiquetera Bluetooth o del sistema
 */
export async function printTestTicket(restaurantName = "Komi POS"): Promise<{ success: boolean; error?: string }> {
  const result = await smartPrintTicket({
    orderId: "PRUEBA-" + Math.floor(100 + Math.random() * 900),
    restaurantName,
    orderType: "mesa",
    tableNumber: 1,
    customerName: "Prueba de Hardware",
    paymentMethod: "Efectivo",
    createdAt: new Date().toISOString(),
    items: [
      { title: "Prueba de Impresión Komi", quantity: 1, price: 0 },
    ],
    total: 0,
  });
  return { success: result.success, error: result.success ? undefined : result.message };
}
