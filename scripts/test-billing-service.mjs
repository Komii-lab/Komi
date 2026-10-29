import { issueInvoice } from '../lib/services/billing.service.ts';

console.log('🧪 Probando issueInvoice en Komi.com...\n');

async function run() {
  // 1. Probar emisión de Nota de Venta (NTV)
  console.log('1. Emitiendo Nota de Venta interna (NTV)...');
  const ntv = await issueInvoice({
    docType: 'NTV',
    items: [
      { name: 'Ceviche Mixto Especial', price: 35.0, quantity: 1 },
      { name: 'Cerveza Cusqueña 330ml', price: 12.0, quantity: 2 },
    ],
    customer: {
      tipoDoc: 'ninguno',
      numDoc: '',
      denominacion: 'CLIENTE MOSTRADOR',
    },
    paymentMethod: 'YAPE',
  }, 'quebravazo');

  console.log('   Número emitido:', ntv.formattedNumber);
  console.log('   Total:', ntv.total, 'Soles');
  console.log('   Estado SUNAT:', ntv.sunatStatus);
  console.log('   QR String:', ntv.qrString);
  if (ntv.docType !== 'NTV' || ntv.sunatStatus !== 'LOCAL' || ntv.total !== 59.0) {
    throw new Error('Fallo en emisión de NTV');
  }
  console.log('   ✅ Nota de Venta emitida correctamente.\n');

  // 2. Probar emisión de Boleta de Venta
  console.log('2. Emitiendo Boleta Electrónica (B001)...');
  const boleta = await issueInvoice({
    docType: 'BOLETA',
    items: [
      { name: 'Arroz con Mariscos', price: 42.0, quantity: 1 },
      { name: 'Limonada Frozen 1L', price: 18.0, quantity: 1 },
    ],
    customer: {
      tipoDoc: 'dni',
      numDoc: '44556677',
      denominacion: 'CARLOS ALVAREZ',
    },
    paymentMethod: 'Tarjeta Visa',
  }, 'quebravazo');

  console.log('   Número emitido:', boleta.formattedNumber);
  console.log('   Subtotal:', boleta.subtotal, 'IGV:', boleta.igv, 'Total:', boleta.total);
  console.log('   Monto en letras:', boleta.amountInWords);
  console.log('   Estado SUNAT:', boleta.sunatStatus);
  console.log('   Hash:', boleta.hash);
  if (boleta.docType !== 'BOLETA' || boleta.total !== 60.0 || boleta.subtotal + boleta.igv !== 60.0) {
    throw new Error('Fallo en cálculos o emisión de Boleta');
  }
  console.log('   ✅ Boleta Electrónica calculada y emitida correctamente.\n');

  // 3. Probar emisión de Factura Electrónica
  console.log('3. Emitiendo Factura Electrónica (F001)...');
  const factura = await issueInvoice({
    docType: 'FACTURA',
    items: [
      { name: 'Ronda Marina Familiar (Para 4)', price: 120.0, quantity: 1 },
    ],
    customer: {
      tipoDoc: 'ruc',
      numDoc: '20123456789',
      denominacion: 'INVERSIONES GASTRONOMICAS DEL SUR S.A.C.',
      direccion: 'Av. Las Palmeras 450, Pisco, Ica',
    },
    paymentMethod: 'Transferencia BCP',
  }, 'quebravazo');

  console.log('   Número emitido:', factura.formattedNumber);
  console.log('   Cliente RUC:', factura.cliente.numDoc, '-', factura.cliente.denominacion);
  console.log('   Subtotal:', factura.subtotal, 'IGV:', factura.igv, 'Total:', factura.total);
  console.log('   Estado SUNAT:', factura.sunatStatus);
  if (factura.docType !== 'FACTURA' || factura.total !== 120.0) {
    throw new Error('Fallo en emisión de Factura');
  }
  console.log('   ✅ Factura Electrónica emitida con éxito.\n');

  console.log('🎉 ¡Prueba de servicio billing.service completada con éxito!');
}

run().catch((err) => {
  console.error('❌ Error en prueba:', err);
  process.exit(1);
});
