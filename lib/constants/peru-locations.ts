// lib/constants/peru-locations.ts
// Catálogo estructurado de Departamentos, Provincias y Distritos del Perú (Ubigeo)
// Optimizado para delivery gastronómico y tiendas online

export interface PeruDepartment {
  name: string;
  provinces: {
    name: string;
    districts: string[];
  }[];
}

export const PERU_LOCATIONS: PeruDepartment[] = [
  {
    name: "Ica",
    provinces: [
      {
        name: "Pisco",
        districts: [
          "San Andrés",
          "Pisco Centro",
          "Paracas",
          "Túpac Amaru Inca",
          "San Clemente",
          "Humay",
          "Independencia",
          "Huancano",
        ],
      },
      {
        name: "Ica",
        districts: [
          "Ica Cercado",
          "Subtanjalla",
          "La Tinguiña",
          "Parcona",
          "San Juan Bautista",
          "Los Aquijes",
          "Santiago",
          "Salas Guadalupe",
          "Pachacútec",
          "Ocucaje",
          "Pueblo Nuevo",
          "San José de los Molinos",
          "Tate",
          "Yauca del Rosario",
        ],
      },
      {
        name: "Chincha",
        districts: [
          "Chincha Alta",
          "Chincha Baja",
          "Sunampe",
          "Pueblo Nuevo",
          "Grocio Prado",
          "Alto Larán",
          "El Carmen",
          "Tambo de Mora",
          "Chavín",
          "San Juan de Yanac",
          "San Pedro de Huacarpana",
        ],
      },
      {
        name: "Nasca",
        districts: ["Nasca", "Marcona", "Vista Alegre", "Changuillo", "El Ingenio"],
      },
      {
        name: "Palpa",
        districts: ["Palpa", "Llipata", "Río Grande", "Santa Cruz", "Tibillo"],
      },
    ],
  },
  {
    name: "Lima",
    provinces: [
      {
        name: "Lima Metropolitana",
        districts: [
          "Cercado de Lima",
          "Miraflores",
          "San Isidro",
          "Santiago de Surco",
          "San Borja",
          "Barranco",
          "San Miguel",
          "Magdalena del Mar",
          "Jesús María",
          "Pueblo Libre",
          "Lince",
          "Los Olivos",
          "San Martín de Porres",
          "Comas",
          "Independencia",
          "San Juan de Lurigancho",
          "San Juan de Miraflores",
          "Villa María del Triunfo",
          "Villa El Salvador",
          "Ate",
          "Santa Anita",
          "Chorrillos",
          "Surquillo",
          "Breña",
          "Rímac",
          "Puente Piedra",
          "Carabayllo",
          "Lurín",
          "Pachacámac",
          "Ancón",
          "Santa Rosa",
          "Chaclacayo",
          "Lurigancho - Chosica",
          "Cieneguilla",
          "Punta Hermosa",
          "Punta Negra",
          "San Bartolo",
          "Santa María del Mar",
          "Pucusana",
        ],
      },
      {
        name: "Cañete",
        districts: [
          "San Vicente de Cañete",
          "Imperial",
          "Mala",
          "Asia",
          "Cerro Azul",
          "Chilca",
          "Lunahuaná",
          "Nuevo Imperial",
          "Quilmaná",
          "San Antonio",
          "San Luis",
          "Santa Cruz de Flores",
        ],
      },
      {
        name: "Huaral",
        districts: ["Huaral", "Chancay", "Aucallama"],
      },
      {
        name: "Barranca",
        districts: ["Barranca", "Paramonga", "Pativilca", "Supe", "Supe Puerto"],
      },
      {
        name: "Huaura",
        districts: ["Huacho", "Hualmay", "Santa María", "Sayán", "Huaura", "Caleta de Carquín"],
      },
    ],
  },
  {
    name: "Callao",
    provinces: [
      {
        name: "Callao",
        districts: [
          "Callao Cercado",
          "Bellavista",
          "Carmen de la Legua Reynoso",
          "La Perla",
          "La Punta",
          "Ventanilla",
          "Mi Perú",
        ],
      },
    ],
  },
  {
    name: "Arequipa",
    provinces: [
      {
        name: "Arequipa",
        districts: [
          "Arequipa Cercado",
          "Alto Selva Alegre",
          "Cayma",
          "Cerro Colorado",
          "Characato",
          "Jacobo Hunter",
          "José Luis Bustamante y Rivero",
          "Mariano Melgar",
          "Miraflores",
          "Paucarpata",
          "Sabandía",
          "Sachaca",
          "Socabaya",
          "Tiabaya",
          "Yanahuara",
          "Yura",
        ],
      },
      {
        name: "Camaná",
        districts: ["Camaná", "José María Quimper", "Mariscal Cáceres", "Nicolás de Piérola", "Ocoña", "Quilca", "Samuel Pastor"],
      },
      {
        name: "Islay",
        districts: ["Mollendo", "Cocachacra", "Dean Valdivia", "Islay", "Mejía", "Punta de Bombón"],
      },
    ],
  },
  {
    name: "La Libertad",
    provinces: [
      {
        name: "Trujillo",
        districts: [
          "Trujillo",
          "El Porvenir",
          "Florencia de Mora",
          "Huanchaco",
          "La Esperanza",
          "Laredo",
          "Moche",
          "Salaverry",
          "Víctor Larco Herrera",
        ],
      },
      {
        name: "Chepén",
        districts: ["Chepén", "Pacanga", "Pueblo Nuevo"],
      },
      {
        name: "Pacasmayo",
        districts: ["San Pedro de Lloc", "Guadalupe", "Jequetepeque", "Pacasmayo", "San José"],
      },
    ],
  },
  {
    name: "Lambayeque",
    provinces: [
      {
        name: "Chiclayo",
        districts: [
          "Chiclayo",
          "José Leonardo Ortiz",
          "La Victoria",
          "Pimentel",
          "Monsefú",
          "Reque",
          "Pomalca",
          "Santa Rosa",
        ],
      },
      {
        name: "Lambayeque",
        districts: ["Lambayeque", "Mórrope", "Motupe", "Olmos", "Jayanca", "Túcume", "Íllimo"],
      },
    ],
  },
  {
    name: "Piura",
    provinces: [
      {
        name: "Piura",
        districts: ["Piura", "Castilla", "Catacaos", "Veintiséis de Octubre", "La Arena", "La Unión", "Tambo Grande"],
      },
      {
        name: "Sullana",
        districts: ["Sullana", "Bellavista", "Marcavelica", "Querecotillo"],
      },
      {
        name: "Talara",
        districts: ["Pariñas", "El Alto", "La Brea", "Lobitos", "Los Órganos", "Máncora"],
      },
      {
        name: "Paita",
        districts: ["Paita", "Colán", "Amotape", "La Huaca", "Tamarindo", "Vichayal"],
      },
    ],
  },
  {
    name: "Cusco",
    provinces: [
      {
        name: "Cusco",
        districts: ["Cusco", "Wanchaq", "San Sebastián", "San Jerónimo", "Santiago", "Saylla", "Poroy"],
      },
      {
        name: "Urubamba",
        districts: ["Urubamba", "Ollantaytambo", "Chinchero", "Maras", "Machupicchu", "Yucay"],
      },
    ],
  },
  {
    name: "Junín",
    provinces: [
      {
        name: "Huancayo",
        districts: ["Huancayo", "El Tambo", "Chilca", "Pilcomayo", "San Jerónimo de Tunán", "Hualhuas", "Sapallanga"],
      },
      {
        name: "Tarma",
        districts: ["Tarma", "Acobamba", "Huaricolca", "Palcamayo", "San Pedro de Cajas"],
      },
    ],
  },
  {
    name: "Áncash",
    provinces: [
      {
        name: "Santa",
        districts: ["Chimbote", "Nuevo Chimbote", "Coishco", "Santa", "Samanco", "Nepeña"],
      },
      {
        name: "Huaraz",
        districts: ["Huaraz", "Independencia", "Tarica", "Jangas"],
      },
    ],
  },
  {
    name: "San Martín",
    provinces: [
      {
        name: "San Martín",
        districts: ["Tarapoto", "Morales", "La Banda de Shilcayo", "Cacatachi", "Juan Guerra"],
      },
      {
        name: "Moyobamba",
        districts: ["Moyobamba", "Calzada", "Habana", "Jepelacio", "Soritor", "Yantaló"],
      },
    ],
  },
  {
    name: "Loreto",
    provinces: [
      {
        name: "Maynas",
        districts: ["Iquitos", "Punchana", "Belén", "San Juan Bautista"],
      },
    ],
  },
  {
    name: "Tacna",
    provinces: [
      {
        name: "Tacna",
        districts: [
          "Tacna",
          "Alto de la Alianza",
          "Ciudad Nueva",
          "Coronel Gregorio Albarracín Lanchipa",
          "Pocollay",
          "Calana",
        ],
      },
    ],
  },
  {
    name: "Huánuco",
    provinces: [
      {
        name: "Huánuco",
        districts: ["Huánuco", "Amarilis", "Pillco Marca", "Santa María del Valle"],
      },
    ],
  },
  {
    name: "Ayacucho",
    provinces: [
      {
        name: "Huamanga",
        districts: ["Ayacucho", "Carmen Alto", "San Juan Bautista", "Andrés Avelino Cáceres Dorregaray", "Jesús Nazareno"],
      },
    ],
  },
  {
    name: "Cajamarca",
    provinces: [
      {
        name: "Cajamarca",
        districts: ["Cajamarca", "Baños del Inca", "Llacanora", "Jesús"],
      },
    ],
  },
  {
    name: "Puno",
    provinces: [
      {
        name: "Puno",
        districts: ["Puno", "Acora", "Chucuito", "Paucarcolla", "Platería"],
      },
      {
        name: "San Román",
        districts: ["Juliaca", "Caracoto", "Cabana", "Cabanillas"],
      },
    ],
  },
  {
    name: "Moquegua",
    provinces: [
      {
        name: "Mariscal Nieto",
        districts: ["Moquegua", "Samegua", "Torata", "Carumas"],
      },
      {
        name: "Ilo",
        districts: ["Ilo", "Pacocha", "El Algarrobal"],
      },
    ],
  },
  {
    name: "Tumbes",
    provinces: [
      {
        name: "Tumbes",
        districts: ["Tumbes", "Corrales", "La Cruz", "Pampas de Hospital", "San Jacinto", "San Juan de la Virgen"],
      },
      {
        name: "Zarumilla",
        districts: ["Zarumilla", "Aguas Verdes", "Matapalo", "Papayal"],
      },
    ],
  },
];

export function getProvincesForDepartment(departmentName: string): string[] {
  const dept = PERU_LOCATIONS.find(
    (d) => d.name.toLowerCase() === departmentName.toLowerCase().trim()
  );
  return dept ? dept.provinces.map((p) => p.name) : [];
}

export function getDistrictsForProvince(departmentName: string, provinceName: string): string[] {
  const dept = PERU_LOCATIONS.find(
    (d) => d.name.toLowerCase() === departmentName.toLowerCase().trim()
  );
  if (!dept) return [];
  const prov = dept.provinces.find(
    (p) => p.name.toLowerCase() === provinceName.toLowerCase().trim()
  );
  return prov ? prov.districts : [];
}
