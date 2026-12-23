import type { LightRadius } from "../content";
import type { Size } from "../types";

/** The big families of props, in the order of the panel. */
export const PROP_GROUPS = [
  "furniture",
  "light",
  "nature",
  "treasure",
  "danger",
  "place",
  "building",
] as const;
export type PropGroup = (typeof PROP_GROUPS)[number];

/** Something for the map that is not a creature. It becomes a token, free to change. */
export interface Prop {
  /** Also the id of its model, in 2D and 3D. */
  id: string;
  name: string;
  /** The id of its category. */
  category: string;
  size: Size;
  /** The color of the token, which also dyes the cloth and the paint of some models. */
  color: string;
  /** The drawing of the token where its model cannot be shown. */
  emblem: string;
  light?: LightRadius;
  description: string;
  gmNotes?: string;
  /** Hidden until the GM shows it. */
  hidden?: boolean;
  /** Part of the place, like a floor: it does not move by accident and players remember it. */
  fixed?: boolean;
}

export interface PropCategory {
  id: string;
  name: string;
  group: PropGroup;
  emblem: string;
  color: string;
  props: readonly Prop[];
}

const WOOD = "#9a6b43";
const STONE = "#8d8a86";
const IRON = "#7b8794";
const GOLD = "#d9a441";
const LEAF = "#5f9a5b";
const FIRE = "#e8641c";
const MAGIC = "#8f6be0";
const BLOOD = "#c8443c";
const BLUE = "#4f7fc4";
const ICE = "#7fd0e8";
const GREEN = "#57b36a";
const CREAM = "#d9c39a";

const TORCH: LightRadius = { bright: 20, dim: 20 };
const BRAZIER: LightRadius = { bright: 30, dim: 30 };
const LANTERN: LightRadius = { bright: 30, dim: 30 };
const CANDLE: LightRadius = { bright: 5, dim: 5 };
const glow = (color: string, bright = 10, dim = 10): LightRadius => ({ bright, dim, color });

type Changes = Partial<Omit<Prop, "id" | "name" | "description" | "category">>;
type Row = readonly [id: string, name: string, description: string, changes?: Changes];

function category(
  id: string,
  name: string,
  group: PropGroup,
  usual: Pick<Prop, "size" | "color" | "emblem"> & Changes,
  rows: readonly Row[],
): PropCategory {
  const props = rows.map(([prop, title, description, changes]) => ({
    ...{ id: prop, name: title, category: id, description },
    ...usual,
    ...changes,
  }));
  return { id, name, group, emblem: usual.emblem, color: usual.color, props };
}

export const PROP_CATEGORIES: readonly PropCategory[] = [
  category("tables", "Mesas", "furniture", { size: "large", color: WOOD, emblem: "table" }, [
    ["table", "Mesa", "Una mesa pesada. Volcada, da media cobertura."],
    ["table-round", "Mesa redonda", "Una mesa redonda con marcas de vasos."],
    ["table-small", "Mesita", "Una mesa chica, para dos personas.", { size: "medium" }],
    ["table-long", "Mesa de banquete", "Una mesa larga, para doce comensales.", { size: "gargantuan" }],
    ["table-served", "Mesa servida", "Platos, jarras y restos de una comida."],
    ["table-cloth", "Mesa con mantel", "Un mantel limpio llega casi hasta el piso.", { color: BLOOD }],
    ["table-fallen", "Mesa volcada", "Una mesa tumbada de costado. Da media cobertura."],
    ["table-broken", "Mesa rota", "Una mesa partida al medio."],
    ["desk", "Escritorio", "Papeles, tinta y una vela apagada.", { gmNotes: "Investigación CD 12: hay un cajón con doble fondo." }],
    ["table-war", "Mesa de mapas", "Un mapa de la región, con fichas de madera."],
    ["table-alchemy", "Mesa de alquimia", "Frascos, un alambique y manchas de colores. Hay un mechero encendido.", { emblem: "potion", light: { bright: 5, dim: 5 } }],
    ["workbench", "Banco de trabajo", "Herramientas colgadas y virutas de madera."],
    ["table-stone", "Mesa de piedra", "Una losa sobre dos bloques.", { color: STONE }],
    ["counter", "Mostrador", "Una barra lustrada por muchos codos. Da media cobertura."],
    ["counter-corner", "Esquina de mostrador", "La vuelta de una barra.", { size: "medium" }],
  ]),
  category("seats", "Asientos", "furniture", { size: "small", color: WOOD, emblem: "chair" }, [
    ["chair", "Silla", "Una silla que cruje."],
    ["chair-noble", "Silla tapizada", "Una silla de respaldo alto, tapizada.", { color: BLOOD }],
    ["stool", "Banqueta", "Una banqueta de tres patas."],
    ["bench", "Banco largo", "Un banco para tres personas.", { size: "large" }],
    ["pew", "Banco de iglesia", "Un banco con respaldo, gastado de tanto rezar.", { size: "large" }],
    ["armchair", "Sillón", "Un sillón hundido, frente al fuego.", { size: "medium", color: "#7d4a3a" }],
    ["throne", "Trono", "Un trono de piedra y oro.", { size: "medium", color: BLOOD }],
    ["throne-bone", "Trono de huesos", "Un trono hecho con los que perdieron.", { size: "medium", color: STONE }],
    ["chair-broken", "Silla rota", "Le falta una pata. Las astillas todavía sirven."],
  ]),
  category("beds", "Camas", "furniture", { size: "large", color: "#8a5a4a", emblem: "bed" }, [
    ["bed", "Cama", "Una cama con mantas gastadas."],
    ["bed-double", "Cama doble", "Una cama ancha, con dos almohadas.", { color: BLUE }],
    ["bed-canopy", "Cama con dosel", "Cortinas pesadas cuelgan de cuatro postes.", { color: BLOOD }],
    ["bunk", "Litera", "Dos camas, una sobre la otra.", { color: LEAF }],
    ["cot", "Catre", "Lona tensa sobre un marco de madera.", { color: CREAM }],
    ["bedroll", "Bolsa de dormir", "Una manta enrollada junto a una mochila.", { color: LEAF }],
    ["straw-bed", "Jergón", "Paja cubierta con una manta. Algo se mueve adentro.", { color: CREAM }],
    ["hammock", "Hamaca", "Una hamaca entre dos postes.", { color: BLUE }],
    ["crib", "Cuna", "Una cuna de madera. Se mece sola.", { size: "medium", color: CREAM }],
  ]),
  category("shelves", "Estantes y armarios", "furniture", { size: "large", color: WOOD, emblem: "books" }, [
    ["bookshelf", "Biblioteca", "Estantes repletos de libros.", { gmNotes: "Investigación CD 13: un libro es falso y abre un hueco." }],
    ["bookshelf-narrow", "Biblioteca angosta", "Una columna de libros hasta el techo.", { size: "medium" }],
    ["bookshelf-empty", "Estantería vacía", "Solo queda polvo, y la marca de lo que hubo."],
    ["bookshelf-fallen", "Biblioteca caída", "Los libros quedaron desparramados. Terreno difícil."],
    ["shelf-potions", "Estante de pociones", "Frascos de colores, casi todos con etiqueta.", { emblem: "potion" }],
    ["shelf-goods", "Estante de mercadería", "Cajas, rollos, vasijas y sogas."],
    ["shelf-bottles", "Estante de botellas", "Vinos, licores y algo que no conviene probar."],
    ["wardrobe", "Ropero", "Un ropero de dos puertas, con llave.", { emblem: "crate" }],
    ["dresser", "Cómoda", "Tres cajones y un espejo opaco.", { emblem: "crate" }],
    ["weapon-rack", "Armero", "Lanzas, espadas y hachas en fila.", { emblem: "sword", color: IRON }],
    ["armor-stand", "Soporte de armadura", "Una armadura vacía. Por ahora.", { size: "medium", emblem: "shield", color: IRON }],
    ["scroll-rack", "Estante de pergaminos", "Cientos de rollos en casilleros.", { emblem: "scroll" }],
  ]),
  category("barrels", "Barriles y toneles", "furniture", { size: "small", color: WOOD, emblem: "barrel" }, [
    ["barrel", "Barril", "Un barril cerrado. CA 15, 10 PG."],
    ["barrel-water", "Barril abierto", "Lleno de agua de lluvia."],
    ["barrel-lying", "Barril acostado", "Un barril calzado con cuñas."],
    ["barrel-stack", "Pila de barriles", "Tres barriles, uno sobre otros dos.", { size: "large" }],
    ["keg", "Tonel con canilla", "Un tonel sobre un soporte. Gotea."],
    ["barrel-powder", "Barril de pólvora", "Una mecha corta asoma de la tapa.", { emblem: "danger", gmNotes: "Con fuego explota: 7d6 de fuego en 10 pies, Destreza CD 12 mitad." }],
    ["barrel-fish", "Barril de pescado", "Pescado en salmuera. Se huele de lejos."],
    ["barrel-broken", "Barril roto", "Duelas y aros por el suelo."],
    ["bucket", "Balde", "Un balde con un poco de agua.", { size: "tiny" }],
    ["tub", "Tina", "Una tina para bañarse, todavía tibia.", { size: "medium" }],
  ]),
  category("crates", "Cajones y bolsas", "furniture", { size: "medium", color: WOOD, emblem: "crate" }, [
    ["crate", "Cajón", "Un cajón clavado. Da media cobertura."],
    ["crate-open", "Cajón abierto", "Paja, y el hueco de algo que ya no está."],
    ["crate-stack", "Pila de cajones", "Cajones apilados sin mucho cuidado. Da tres cuartos de cobertura.", { size: "large" }],
    ["crate-long", "Cajón largo", "Del largo de una persona.", { size: "large" }],
    ["crate-fruit", "Cajón de fruta", "Manzanas brillantes."],
    ["crate-vegetables", "Cajón de verdura", "Zanahorias, repollos y calabazas."],
    ["crate-covered", "Carga tapada", "Una lona atada con sogas cubre la carga.", { size: "large", color: CREAM }],
    ["sack", "Bolsa", "Una bolsa de arpillera.", { size: "small" }],
    ["sacks", "Bolsas de grano", "Bolsas de harina y de trigo."],
    ["basket", "Canasto", "Un canasto con pan.", { size: "small" }],
  ]),
  category("textiles", "Telas y estandartes", "furniture", { size: "medium", color: BLOOD, emblem: "banner" }, [
    ["banner", "Estandarte", "Una tela con un escudo de armas."],
    ["banner-wall", "Pendón de pared", "Un pendón largo cuelga de la pared."],
    ["banner-torn", "Estandarte roto", "Quemado y pisoteado."],
    ["flag", "Bandera", "Una bandera en su mástil.", { color: BLUE }],
    ["tapestry", "Tapiz", "Un tapiz con una escena de caza.", { size: "large", gmNotes: "Percepción CD 14: detrás corre aire." }],
    ["curtain", "Cortina", "Una cortina pesada. No se ve qué hay detrás.", { size: "large" }],
    ["sign", "Cartel colgante", "Un cartel de madera que se mueve con el viento.", { color: GOLD }],
    ["rug", "Alfombra", "Una alfombra con flecos.", { size: "huge", fixed: true }],
    ["rug-round", "Alfombra redonda", "Una alfombra tejida en espiral.", { size: "large", color: BLUE, fixed: true }],
    ["rug-runner", "Alfombra de pasillo", "Una tira larga de tela roja.", { size: "gargantuan", fixed: true }],
    ["rug-bear", "Piel de oso", "Todavía tiene la cabeza.", { size: "large", color: "#6b4a34", fixed: true }],
  ]),
  category("vehicles", "Carros y botes", "furniture", { size: "large", color: WOOD, emblem: "cart" }, [
    ["cart", "Carreta", "Una carreta de carga."],
    ["cart-hay", "Carreta con heno", "Alguien podría esconderse adentro."],
    ["cart-covered", "Carromato", "Una casa sobre ruedas, con techo de lona.", { size: "huge", color: CREAM }],
    ["cart-merchant", "Carro de mercader", "Un carro que se abre como un puesto.", { size: "huge", color: BLOOD }],
    ["cart-broken", "Carreta rota", "Una rueda partida y la carga por el suelo."],
    ["wheelbarrow", "Carretilla", "Una carretilla con tierra.", { size: "medium" }],
    ["boat", "Bote", "Un bote de remos. Entran cuatro.", { size: "huge" }],
    ["raft", "Balsa", "Troncos atados con soga.", { size: "huge" }],
  ]),

  category("fires", "Fuegos y hogares", "light", { size: "small", color: FIRE, emblem: "flame", light: TORCH }, [
    ["campfire", "Fogata", "Un fuego que alguien alimentó hace poco."],
    ["campfire-pot", "Fogata con olla", "Un guiso se cocina despacio.", { size: "medium" }],
    ["campfire-embers", "Brasas", "El fuego se apagó hace unas horas.", { light: { bright: 5, dim: 5, color: "#ff5a2a" } }],
    ["bonfire", "Hoguera", "Una pila de troncos en llamas. Se ve desde lejos.", { size: "large", light: { bright: 40, dim: 40 } }],
    ["fireplace", "Chimenea", "Una chimenea de piedra con el fuego encendido.", { size: "large", light: { bright: 20, dim: 20 } }],
    ["fireplace-noble", "Chimenea noble", "Mármol tallado y un escudo sobre la repisa.", { size: "large", light: { bright: 20, dim: 20 } }],
    ["forge", "Forja", "Carbones al rojo y un fuelle.", { size: "large", light: { bright: 20, dim: 20, color: "#ff7a2a" } }],
    ["oven", "Horno", "Un horno de barro. Huele a pan.", { size: "large", light: { bright: 10, dim: 10 } }],
  ]),
  category("torches", "Antorchas", "light", { size: "tiny", color: FIRE, emblem: "torch", light: TORCH }, [
    ["torch", "Antorcha", "Una antorcha encendida en la pared."],
    ["torch-standing", "Antorcha clavada", "Una antorcha clavada en el suelo."],
    ["torch-iron", "Antorchero de hierro", "Un pie de hierro con una antorcha."],
    ["torch-fallen", "Antorcha caída", "Alguien la soltó hace un momento."],
    ["torch-blue", "Antorcha fantasma", "Arde azul y no calienta.", { color: BLUE, light: { ...TORCH, color: "#5aa8ff" } }],
    ["torch-green", "Antorcha feérica", "Una llama verde que susurra.", { color: GREEN, light: { ...TORCH, color: "#6fe07a" } }],
  ]),
  category("braziers", "Braseros", "light", { size: "medium", color: FIRE, emblem: "flame", light: BRAZIER }, [
    ["brazier", "Brasero", "Un brasero de hierro lleno de carbones."],
    ["brazier-tripod", "Brasero de trípode", "Tres patas de hierro y una cuba con fuego."],
    ["brazier-stone", "Pebetero de piedra", "Una copa de piedra con fuego."],
    ["brazier-gold", "Pebetero dorado", "Un cuenco de oro con forma de flor.", { color: GOLD }],
    ["brazier-hanging", "Brasero colgante", "Cuelga de cadenas y se balancea."],
    ["brazier-skull", "Brasero de calaveras", "El fuego sale por las órbitas.", { color: GREEN, light: { ...BRAZIER, color: "#6fe07a" } }],
    ["brazier-arcane", "Brasero arcano", "Un fuego violeta que no consume nada.", { color: MAGIC, light: { ...BRAZIER, color: "#a77bff" } }],
  ]),
  category("candles", "Velas y candelabros", "light", { size: "tiny", color: GOLD, emblem: "candle", light: CANDLE }, [
    ["candles", "Velas", "Velas a medio consumir."],
    ["candle", "Vela", "Una vela en su platito."],
    ["candelabra", "Candelabro", "Un candelabro de tres brazos."],
    ["candelabra-standing", "Candelabro de pie", "Un candelabro de hierro, alto como una persona.", { size: "small", light: { bright: 10, dim: 10 } }],
    ["candle-skull", "Calavera con vela", "La cera le corre por la frente."],
    ["candles-ritual", "Velas rituales", "Un círculo de velas negras.", { size: "large", color: BLOOD, light: { bright: 10, dim: 10, color: "#ff8a5a" } }],
    ["chandelier", "Araña", "Una rueda con velas, colgada del techo.", { size: "large", light: { bright: 20, dim: 20 }, gmNotes: "Cortar la soga: Destreza CD 13 o 2d6 contundente en 5 pies." }],
  ]),
  category("lanterns", "Faroles", "light", { size: "tiny", color: GOLD, emblem: "lantern", light: LANTERN }, [
    ["lantern", "Farol", "Un farol de aceite."],
    ["lantern-post", "Farol en un poste", "Un farol que cuelga de un poste de madera.", { size: "small" }],
    ["street-lamp", "Farola", "Una farola de hierro fundido.", { size: "small" }],
    ["lantern-wall", "Farol de pared", "Un farol en su brazo de hierro."],
    ["lantern-paper", "Farol de papel", "Papel de color sobre un marco de bambú.", { color: BLOOD, light: { bright: 10, dim: 20, color: "#ff9a6a" } }],
    ["lantern-ghost", "Farol de ánimas", "Adentro gira algo que parece humo.", { color: ICE, light: { ...LANTERN, color: "#7fe8e0" } }],
    ["lantern-string", "Guirnalda de faroles", "Farolitos entre dos postes.", { size: "gargantuan", light: { bright: 15, dim: 15 } }],
  ]),
  category("crystals", "Cristales", "light", { size: "small", color: MAGIC, emblem: "crystal", light: glow(MAGIC, 10, 20) }, [
    ["crystal", "Cristal luminoso", "Un cristal que late con luz propia."],
    ["crystal-cluster", "Racimo de cristales", "Crecen en todas direcciones.", { size: "medium" }],
    ["crystal-giant", "Cristal gigante", "Más alto que una casa. Zumba.", { size: "large", light: glow(MAGIC, 20, 30) }],
    ["crystal-blue", "Cristales de hielo", "Fríos al tacto.", { size: "medium", color: ICE, light: glow(ICE, 10, 20) }],
    ["crystal-red", "Cristales de sangre", "Tibios, como si tuvieran pulso.", { size: "medium", color: BLOOD, light: glow("#ff5a4a", 10, 20) }],
    ["crystal-green", "Cristales de éter", "El aire tiembla alrededor.", { size: "medium", color: GREEN, light: glow("#6fe08a", 10, 20) }],
    ["crystal-floating", "Cristal flotante", "Gira despacio sobre su base.", { color: BLUE, light: glow("#7ab0ff", 15, 15) }],
    ["geode", "Geoda", "Una roca partida, con luz adentro.", { size: "medium" }],
  ]),

  category("trees", "Árboles", "nature", { size: "large", color: LEAF, emblem: "tree" }, [
    ["tree", "Árbol", "Un tronco ancho, que da cobertura."],
    ["tree-young", "Árbol joven", "Un árbol fino, atado a una estaca.", { size: "medium" }],
    ["tree-ancient", "Árbol milenario", "Raíces como paredes. Tiene un hueco.", { size: "gargantuan" }],
    ["pine", "Pino", "Un pino oscuro."],
    ["pine-snowy", "Pino nevado", "Las ramas cuelgan por el peso de la nieve.", { color: ICE }],
    ["birch", "Abedul", "Corteza blanca con marcas negras."],
    ["tree-autumn", "Árbol de otoño", "Las hojas ya son rojas.", { color: "#d07a35" }],
    ["cherry", "Cerezo", "Una nube de flores.", { color: "#e8a0b8" }],
    ["willow", "Sauce", "Sus ramas llegan al suelo. Se puede estar adentro."],
    ["palm", "Palmera", "Una palmera inclinada."],
    ["tree-dead", "Árbol seco", "Ninguna hoja, y muchos cuervos.", { color: STONE }],
    ["stump", "Tocón", "Alguien lo usa para cortar leña.", { size: "medium", color: WOOD }],
    ["log", "Tronco caído", "Da media cobertura. Está cubierto de musgo.", { color: WOOD }],
    ["log-seat", "Troncos para sentarse", "Un tronco partido, junto al fuego.", { color: WOOD }],
  ]),
  category("plants", "Arbustos y plantas", "nature", { size: "medium", color: LEAF, emblem: "bush" }, [
    ["bush", "Arbusto", "Follaje denso donde esconderse."],
    ["bush-large", "Matorral", "Espinas y ramas. Terreno difícil.", { size: "large" }],
    ["bush-flowers", "Arbusto con flores", "Flores que atraen abejas.", { color: "#e07a9a" }],
    ["bush-berries", "Arbusto con bayas", "Bayas rojas y tentadoras.", { gmNotes: "Naturaleza CD 11 para saber si se comen." }],
    ["hedge", "Seto", "Un seto recortado. No deja ver.", { size: "large", fixed: true }],
    ["fern", "Helechos", "Hojas húmedas, altas hasta la cintura."],
    ["grass", "Pasto alto", "Se mueve sin que haya viento."],
    ["flowers", "Flores silvestres", "Flores de todos los colores.", { color: "#e6c24a" }],
    ["reeds", "Juncos", "Crecen en el borde del agua."],
    ["vines", "Enredaderas", "Cuelgan de la pared. Se pueden trepar.", { gmNotes: "Atletismo CD 10 para trepar." }],
    ["planter", "Maceta", "Una planta que alguien riega.", { size: "small" }],
    ["crops", "Sembrado", "Filas de repollos.", { size: "huge" }],
  ]),
  category("rocks", "Rocas", "nature", { size: "large", color: STONE, emblem: "rock" }, [
    ["boulder", "Roca", "Una roca más alta que una persona."],
    ["boulder-mossy", "Roca con musgo", "Verde y resbalosa.", { color: LEAF }],
    ["rocks", "Piedras", "Un grupo de piedras. Terreno difícil.", { size: "medium" }],
    ["rock-spire", "Aguja de piedra", "Una punta de piedra gastada por el viento."],
    ["rock-flat", "Laja", "Una piedra chata, a la altura justa para subirse."],
    ["stalagmites", "Estalagmitas", "Dientes de piedra que crecen desde el suelo.", { size: "medium" }],
    ["rubble", "Escombros", "Lo que queda de una pared. Terreno difícil."],
    ["standing-stone", "Menhir", "Una piedra parada, con marcas viejas.", { size: "medium" }],
    ["stone-circle", "Círculo de piedras", "Siete piedras que alguien puso ahí.", { size: "gargantuan" }],
    ["rock-ice", "Bloque de hielo", "Hay algo oscuro en el centro.", { color: ICE }],
    ["rock-lava", "Roca volcánica", "Las grietas brillan. Quema.", { color: FIRE, light: glow("#ff6a2a", 5, 10), gmNotes: "Tocarla: 1d6 de fuego." }],
  ]),
  category("fungi", "Hongos", "nature", { size: "small", color: MAGIC, emblem: "mushroom" }, [
    ["mushrooms", "Hongos", "Hongos de colores raros.", { gmNotes: "Naturaleza CD 12: comestibles, salvo los azules." }],
    ["mushrooms-red", "Hongos rojos", "Rojos, con pintas blancas.", { color: BLOOD }],
    ["mushroom-giant", "Hongo gigante", "Alto como un árbol.", { size: "large", color: "#b0683f" }],
    ["mushrooms-glowing", "Hongos luminosos", "Una luz azul sale de las láminas.", { size: "medium", color: ICE, light: glow("#5fd8e8", 5, 15) }],
    ["mushroom-ring", "Ronda de hadas", "Un círculo perfecto de hongos.", { size: "huge", color: "#e8d6c0", gmNotes: "Quien entra debe superar una salvación de Carisma CD 13 o se pone a bailar." }],
    ["mushroom-log", "Tronco con hongos", "Crecen en escalones sobre la madera.", { size: "large", color: "#d08a45" }],
    ["puffballs", "Pedos de lobo", "Al pisarlos sueltan una nube.", { color: CREAM, gmNotes: "Esporas: Constitución CD 12 o envenenado durante 1 minuto." }],
  ]),
  category("waters", "Pozos y agua", "nature", { size: "medium", color: STONE, emblem: "water" }, [
    ["well", "Pozo", "Un pozo de piedra con agua oscura al fondo."],
    ["well-roof", "Pozo con techo", "Un techito, una soga y un balde.", { size: "large" }],
    ["fountain", "Fuente", "El agua cae de un plato a otro.", { size: "huge" }],
    ["fountain-wall", "Fuente de pared", "Sale agua de la boca de un león."],
    ["pond", "Estanque", "Agua quieta, con nenúfares.", { size: "gargantuan", color: BLUE, fixed: true }],
    ["pool", "Pileta de piedra", "Una pileta con escalones.", { size: "huge", color: BLUE, fixed: true }],
    ["puddle", "Charco", "Un charco. Refleja algo que no está.", { color: BLUE, fixed: true }],
    ["trough", "Abrevadero", "Agua para los animales.", { size: "large", color: WOOD }],
  ]),

  category("chests", "Cofres", "treasure", { size: "small", color: GOLD, emblem: "chest" }, [
    ["chest", "Cofre", "Un cofre con herrajes y una cerradura.", { gmNotes: "Cerrado: Juego de manos CD 15 con herramientas de ladrón. Adentro: 2d6 × 10 po." }],
    ["chest-open", "Cofre abierto", "Vacío. Alguien llegó antes."],
    ["chest-treasure", "Cofre con tesoro", "Monedas y joyas hasta el borde.", { gmNotes: "Adentro: 4d6 × 10 po y 3 gemas de 50 po." }],
    ["chest-iron", "Cofre de hierro", "Una caja de hierro con dos cerraduras.", { color: IRON, gmNotes: "Juego de manos CD 18, dos veces." }],
    ["chest-ornate", "Cofre real", "Madera oscura con filigranas de oro.", { color: BLOOD }],
    ["chest-small", "Cofrecito", "Entra en una mano.", { size: "tiny" }],
    ["chest-broken", "Cofre roto", "Lo abrieron a hachazos."],
    ["trunk", "Baúl", "Un baúl de viaje con correas.", { size: "medium", color: WOOD }],
    ["mimic", "Cofre con dientes", "Un cofre que respira.", { hidden: true, gmNotes: "Es un mimo. Percepción CD 15 para notar que respira." }],
  ]),
  category("riches", "Oro y joyas", "treasure", { size: "small", color: GOLD, emblem: "coins" }, [
    ["gold-pile", "Montón de oro", "Monedas apiladas sin cuidado."],
    ["coins", "Monedas sueltas", "Unas monedas que alguien perdió.", { size: "tiny" }],
    ["gold-hoard", "Tesoro de dragón", "Una montaña de oro, copas y armas.", { size: "huge" }],
    ["gold-bars", "Lingotes", "Una pirámide de lingotes con sello.", { emblem: "gem" }],
    ["gems", "Gemas", "Piedras preciosas sobre un paño.", { size: "tiny", emblem: "gem", color: BLOOD }],
    ["urn-gold", "Urna de oro", "Una urna con tapa. Pesa más de lo que parece.", { emblem: "gem" }],
    ["crown", "Corona", "Una corona sobre un almohadón.", { size: "tiny", emblem: "gem", color: BLOOD }],
  ]),
  category("pedestals", "Pedestales y vitrinas", "treasure", { size: "medium", color: STONE, emblem: "gem" }, [
    ["pedestal", "Pedestal", "Algo brilla sobre un pedestal.", { gmNotes: "Quitar el objeto activa una trampa, salvo que se reemplace el peso." }],
    ["pedestal-empty", "Pedestal vacío", "El polvo guarda la forma de lo que faltó."],
    ["pedestal-orb", "Orbe", "Un orbe en el que se mueven nubes.", { color: BLUE, light: glow("#7ab0ff", 5, 10) }],
    ["pedestal-sword", "Espada en la piedra", "Una espada clavada hasta la mitad.", { emblem: "sword", gmNotes: "Atletismo CD 20, o ser digno." }],
    ["pedestal-book", "Libro encadenado", "Un libro cerrado con una cadena.", { emblem: "books", color: MAGIC }],
    ["pedestal-idol", "Ídolo dorado", "Una figura de oro que sonríe.", { color: GOLD, gmNotes: "Pesa 5 libras. Al levantarlo, el techo empieza a bajar." }],
    ["display-case", "Vitrina", "Un vidrio protege tres objetos.", { size: "large", color: WOOD }],
  ]),
  category("writings", "Libros y escritos", "treasure", { size: "tiny", color: GOLD, emblem: "scroll" }, [
    ["scroll-case", "Pergamino", "Un pergamino enrollado y lacrado."],
    ["scrolls", "Pergaminos", "Rollos atados con cinta."],
    ["letter", "Carta", "Una carta abierta, con el sello roto."],
    ["book-open", "Libro abierto", "Un libro abierto en la página justa.", { emblem: "books" }],
    ["books-pile", "Pila de libros", "Libros con señaladores por todos lados.", { size: "small", emblem: "books" }],
    ["map", "Mapa", "Un mapa con una cruz.", { size: "small" }],
    ["lectern", "Atril", "Un atril con un libro enorme.", { size: "medium", emblem: "books", color: WOOD }],
    ["notice-board", "Tablón de anuncios", "Pedidos, recompensas y amenazas.", { size: "large", color: WOOD }],
    ["tablet", "Tablilla de piedra", "Un texto en una lengua muerta.", { size: "medium", color: STONE, gmNotes: "Historia CD 15 para leer la primera línea." }],
  ]),
  category("trinkets", "Objetos sueltos", "treasure", { size: "tiny", color: IRON, emblem: "key" }, [
    ["key", "Llave", "Una llave de hierro con dientes raros."],
    ["key-gold", "Llave dorada", "Una llave chica y muy trabajada.", { color: GOLD }],
    ["potion", "Poción", "Un líquido rojo que brilla un poco.", { emblem: "potion", color: BLOOD }],
    ["potions", "Pociones", "Tres frascos distintos.", { emblem: "potion", color: MAGIC }],
    ["mug", "Jarra", "Una jarra de cerveza.", { emblem: "barrel", color: WOOD }],
    ["meal", "Plato de comida", "Un pollo, pan y queso.", { emblem: "flame", color: WOOD }],
    ["sword", "Espada", "Una espada que alguien dejó caer.", { emblem: "sword" }],
    ["shield", "Escudo", "Un escudo con golpes.", { emblem: "shield", color: BLUE }],
    ["backpack", "Mochila", "Una mochila con una manta enrollada.", { emblem: "crate", color: LEAF }],
    ["lute", "Laúd", "Le falta una cuerda.", { emblem: "banner", color: WOOD }],
    ["crystal-ball", "Bola de cristal", "Adentro hay niebla.", { emblem: "crystal", color: MAGIC, light: glow("#a98bff", 0, 5) }],
  ]),

  category("pits", "Fosos", "danger", { size: "large", color: BLOOD, emblem: "danger", hidden: true }, [
    ["pit-trap", "Foso", "Un foso abierto en el suelo.", { gmNotes: "Percepción CD 15 para verlo. Salvación de Destreza CD 13 o caída de 10 pies: 1d6 contundente." }],
    ["pit-spikes", "Foso con estacas", "En el fondo hay estacas.", { gmNotes: "Destreza CD 13 o caída de 10 pies: 1d6 contundente y 2d4 perforante." }],
    ["pit-covered", "Foso tapado", "Ramas y hojas sobre un hueco.", { gmNotes: "Percepción CD 15. Destreza CD 13 o caída de 10 pies: 1d6 contundente." }],
    ["pit-water", "Foso con agua", "Agua oscura. No se ve el fondo.", { hidden: false, color: BLUE }],
    ["pit-lava", "Foso de lava", "El calor se siente desde lejos.", { hidden: false, color: FIRE, light: glow("#ff6a2a", 15, 15), gmNotes: "Entrar o empezar el turno ahí: 6d10 de fuego." }],
    ["pit-acid", "Pozo de ácido", "Burbujea.", { hidden: false, color: GREEN, light: glow("#9be04a", 5, 10), gmNotes: "Entrar o empezar el turno ahí: 3d6 de ácido." }],
    ["chasm", "Grieta", "Una grieta que se traga la luz.", { size: "gargantuan", hidden: false }],
  ]),
  category("traps", "Trampas", "danger", { size: "small", color: BLOOD, emblem: "danger", hidden: true }, [
    ["dart-trap", "Trampa de dardos", "Agujeros pequeños en la pared.", { gmNotes: "Percepción CD 13. Al pisar la baldosa: +6 a impactar, 1d4 perforante y 2d6 de veneno." }],
    ["tile-pressure", "Baldosa falsa", "Una baldosa un poco más baja que las otras.", { gmNotes: "Investigación CD 14 para notarla. Activa lo que elijas." }],
    ["spike-trap", "Pinchos del suelo", "Salen de golpe de los agujeros.", { size: "medium", gmNotes: "Destreza CD 13 o 2d10 perforante." }],
    ["bear-trap", "Cepo para osos", "Dientes de hierro, abiertos.", { gmNotes: "Destreza CD 12 o 1d6 perforante y apresado. Fuerza CD 13 para abrirlo." }],
    ["blade-trap", "Péndulo", "Una hoja que va y viene.", { size: "large", gmNotes: "Destreza CD 14 o 4d10 cortante." }],
    ["flame-trap", "Boca de fuego", "Una cara de piedra con la boca negra de hollín.", { size: "medium", gmNotes: "Destreza CD 13: 4d6 de fuego en una línea de 30 pies, mitad si la supera." }],
    ["tripwire", "Cuerda tensa", "Un hilo a la altura del tobillo.", { size: "large", gmNotes: "Percepción CD 12. Suena una campana y todos saben que estás ahí." }],
    ["net-trap", "Red", "Una red escondida entre las hojas.", { size: "large", gmNotes: "Destreza CD 12 o apresado. CA 10, 20 PG." }],
  ]),
  category("remains", "Restos", "danger", { size: "medium", color: STONE, emblem: "skull" }, [
    ["bones", "Restos", "Huesos viejos, sin orden.", { gmNotes: "Medicina CD 12: murieron por mordeduras." }],
    ["skeleton", "Esqueleto", "Quedó recostado contra la pared."],
    ["skull", "Calavera", "Una calavera sola.", { size: "tiny" }],
    ["skull-pile", "Pila de calaveras", "Alguien las ordenó."],
    ["ribcage", "Costillar gigante", "Se puede pasar por adentro.", { size: "huge" }],
    ["body-covered", "Cuerpo tapado", "Una sábana, y una mano que asoma.", { size: "large", color: CREAM }],
    ["blood", "Mancha de sangre", "Todavía está fresca.", { color: BLOOD, emblem: "water", gmNotes: "Supervivencia CD 11 para seguir el rastro." }],
    ["web", "Telaraña", "Hilos gruesos como sogas. Terreno difícil.", { size: "large", gmNotes: "Destreza CD 12 o apresado. Arde fácil." }],
    ["cocoon", "Capullos", "Uno se mueve.", { size: "large" }],
    ["eggs", "Huevos", "Tibios. Algo late adentro.", { color: LEAF }],
  ]),
  category("runes", "Runas y círculos", "danger", { size: "medium", color: MAGIC, emblem: "rune" }, [
    ["rune", "Runa", "Un símbolo grabado que brilla al acercarse.", { gmNotes: "Arcanos CD 14 para saber qué hace. Explota al tocarla: 3d8 de fuerza, Destreza CD 14 mitad." }],
    ["rune-fire", "Runa de fuego", "Una runa que huele a quemado.", { color: FIRE, gmNotes: "5d8 de fuego en 20 pies, Destreza CD 15 mitad." }],
    ["rune-ice", "Runa de hielo", "Escarcha en forma de estrella.", { color: ICE, gmNotes: "3d8 de frío, Constitución CD 13 mitad." }],
    ["rune-circle", "Círculo de invocación", "Tres anillos con letras que se mueven.", { size: "huge", light: glow(MAGIC, 5, 10) }],
    ["rune-pentacle", "Pentáculo", "Dibujado con sangre, con una vela en cada punta.", { size: "huge", color: BLOOD, light: glow("#ff6a4a", 5, 10) }],
    ["rune-teleport", "Círculo de teletransporte", "Un sello de conexión con otro lugar.", { size: "large", color: ICE, light: glow(ICE, 5, 10) }],
    ["rune-stone", "Piedra rúnica", "Una piedra con letras que brillan.", { light: glow(MAGIC, 5, 10) }],
  ]),

  category("altars", "Altares y tumbas", "place", { size: "large", color: STONE, emblem: "altar" }, [
    ["altar", "Altar", "Una losa con inscripciones gastadas."],
    ["altar-holy", "Altar sagrado", "Un paño blanco, velas y un símbolo de oro.", { color: CREAM, light: { bright: 10, dim: 10 } }],
    ["altar-dark", "Altar oscuro", "Piedra negra con canaletas. Están manchadas.", { color: BLOOD }],
    ["shrine", "Santuario", "Una figura chica con ofrendas.", { size: "medium", light: CANDLE }],
    ["sarcophagus", "Sarcófago", "En la tapa hay un caballero dormido."],
    ["sarcophagus-open", "Sarcófago abierto", "Alguien corrió la tapa. Desde adentro."],
    ["coffin", "Ataúd", "Un ataúd de madera, clavado.", { color: WOOD }],
    ["tombstone", "Lápida", "Un nombre que ya no se lee.", { size: "medium" }],
    ["tombstone-cross", "Tumba con cruz", "Tierra removida hace poco.", { size: "large" }],
    ["tombstone-broken", "Lápida rota", "Partida al medio.", { size: "medium" }],
    ["grave-open", "Fosa abierta", "Una fosa vacía y una pala."],
  ]),
  category("statues", "Estatuas y columnas", "place", { size: "medium", color: STONE, emblem: "statue" }, [
    ["statue", "Estatua", "Una figura de piedra que mira hacia la entrada."],
    ["statue-mage", "Estatua de mago", "Un mago con el báculo en alto."],
    ["statue-angel", "Ángel de piedra", "Se tapa la cara con las manos."],
    ["statue-gargoyle", "Gárgola", "Agazapada, con las alas cerradas.", { gmNotes: "Percepción CD 15: respira." }],
    ["statue-broken", "Estatua rota", "Solo quedan los pies. La cabeza está al lado."],
    ["statue-dragon", "Dragón de piedra", "Un dragón enroscado, con las alas abiertas.", { size: "huge" }],
    ["bust", "Busto", "Un busto de alguien importante.", { size: "small" }],
    ["column", "Columna", "Da cobertura total a quien se esconde detrás.", { fixed: true }],
    ["column-broken", "Columna rota", "Los pedazos están por el suelo."],
    ["obelisk", "Obelisco", "Símbolos en las cuatro caras.", { size: "large" }],
    ["totem", "Tótem", "Tres caras talladas, una sobre otra.", { color: WOOD }],
  ]),
  category("portals", "Portales", "place", { size: "large", color: MAGIC, emblem: "portal", light: glow(MAGIC) }, [
    ["portal", "Portal", "Un arco lleno de una luz que gira."],
    ["portal-ring", "Anillo planar", "Un anillo de metal que flota.", { color: BLUE, light: glow("#7ab0ff") }],
    ["portal-infernal", "Portal infernal", "Cuernos de obsidiana y calor.", { color: FIRE, light: glow("#ff5a2a", 15, 15) }],
    ["portal-fey", "Portal feérico", "Dos árboles se abrazan y entre ellos hay otro bosque.", { color: GREEN, light: glow("#6fe08a") }],
    ["portal-floor", "Portal en el suelo", "Un remolino en el piso.", { color: ICE, light: glow(ICE) }],
    ["mirror", "Espejo mágico", "Refleja otra habitación.", { size: "medium", color: ICE, light: glow(ICE, 0, 5) }],
  ]),
  category("stairs", "Escaleras", "place", { size: "large", color: STONE, emblem: "stairs", fixed: true }, [
    ["stairs", "Escalera que baja", "Escalones que bajan a la oscuridad."],
    ["stairs-up", "Escalera de piedra", "Escalones de piedra que suben."],
    ["stairs-wood", "Escalera de madera", "Una escalera con baranda.", { color: WOOD }],
    ["stairs-spiral", "Escalera caracol", "Sube girando alrededor de un poste."],
    ["ladder", "Escalera de mano", "Apoyada contra la pared.", { size: "medium", color: WOOD, fixed: false }],
    ["trapdoor", "Trampilla", "Una puerta en el piso, con argolla.", { size: "medium", color: WOOD }],
    ["stage", "Tarima", "Un escenario de madera.", { size: "gargantuan", color: WOOD }],
  ]),
  category("tents", "Tiendas y puestos", "place", { size: "large", color: LEAF, emblem: "tent" }, [
    ["tent", "Tienda", "Una tienda de campaña."],
    ["tent-large", "Pabellón", "Un pabellón de lona a rayas.", { size: "gargantuan", color: BLOOD }],
    ["tent-lean", "Toldo", "Una lona entre dos palos.", { color: CREAM }],
    ["yurt", "Yurta", "Una tienda redonda de pieles.", { size: "gargantuan", color: CREAM }],
    ["stall", "Puesto de mercado", "Un mostrador bajo un toldo a rayas.", { size: "huge", color: BLOOD }],
    ["stall-fruit", "Puesto de frutas", "Fruta y verdura en cajones.", { size: "huge", color: GREEN }],
    ["stall-weapons", "Puesto de armas", "Espadas, escudos y mucha labia.", { size: "huge", color: BLUE }],
    ["stall-potions", "Puesto de pociones", "Frascos de colores bajo un toldo.", { size: "huge", color: MAGIC }],
  ]),
  category("mechanisms", "Palancas y mecanismos", "place", { size: "tiny", color: IRON, emblem: "lever" }, [
    ["lever", "Palanca", "Una palanca trabada por el óxido."],
    ["lever-wall", "Palanca de pared", "Una palanca que baja con un chasquido."],
    ["wheel", "Rueda de hierro", "Hay que girarla entre dos.", { size: "small" }],
    ["winch", "Torno", "Una soga gruesa baja hasta la oscuridad.", { size: "medium", color: WOOD }],
    ["gears", "Engranajes", "Engranajes de bronce que no encajan del todo.", { size: "medium", color: GOLD, fixed: true }],
    ["chain", "Cadena", "Cuelga del techo. Invita a tirar.", { size: "small" }],
    ["control-stone", "Consola rúnica", "Cuatro cristales y un hueco para otro.", { size: "medium", color: BLUE, light: glow("#7ab0ff", 0, 5) }],
  ]),
  category("outdoors", "Oficios y exterior", "place", { size: "medium", color: WOOD, emblem: "crate" }, [
    ["anvil", "Yunque", "Un yunque sobre un tronco, con un martillo.", { color: IRON }],
    ["grindstone", "Piedra de afilar", "Gira con un pedal."],
    ["cauldron", "Caldero", "Algo verde burbujea.", { color: GREEN, emblem: "potion", light: glow("#8fe05a", 0, 5) }],
    ["loom", "Telar", "Una tela a medio tejer.", { size: "large", color: BLUE }],
    ["dummy", "Muñeco de práctica", "Paja, arpillera y muchos golpes."],
    ["target", "Blanco de tiro", "Tres flechas clavadas, una en el centro.", { color: BLOOD }],
    ["signpost", "Señalero", "Tres flechas de madera. Una apunta mal."],
    ["scarecrow", "Espantapájaros", "Los cuervos no le creen.", { color: CREAM }],
    ["haystack", "Parva", "Un montón de paja con una horquilla.", { size: "large", color: GOLD }],
    ["hay-bale", "Fardo", "Un fardo atado con soga.", { color: GOLD }],
    ["woodpile", "Leña", "Troncos cortados y apilados.", { size: "large" }],
    ["hitching-post", "Palenque", "Para atar los caballos.", { size: "large" }],
    ["stocks", "Cepo", "Un cepo para castigos públicos.", { size: "large" }],
    ["cage", "Jaula", "Una jaula de hierro. La puerta está abierta.", { size: "large", color: IRON }],
    ["bridge", "Puente", "Un puente de madera con barandas.", { size: "gargantuan", fixed: true }],
    ["dock", "Muelle", "Tablones sobre pilotes.", { size: "gargantuan", fixed: true }],
  ]),

  category("floors", "Pisos", "building", { size: "gargantuan", color: STONE, emblem: "table", fixed: true }, [
    ["floor-wood", "Piso de madera", "Tablones de roble.", { color: WOOD }],
    ["floor-wood-2", "Piso de madera chico", "Tablones de roble.", { size: "large", color: WOOD }],
    ["floor-planks", "Piso de tablones viejos", "Tablones grises con huecos.", { color: WOOD }],
    ["floor-stone", "Piso de piedra", "Lajas de piedra."],
    ["floor-stone-2", "Piso de piedra chico", "Lajas de piedra.", { size: "large" }],
    ["floor-cobble", "Empedrado", "Adoquines gastados."],
    ["floor-marble", "Piso de mármol", "Baldosas blancas y negras."],
    ["floor-marble-2", "Piso de mármol chico", "Baldosas blancas y negras.", { size: "large" }],
    ["floor-dungeon", "Piso de mazmorra", "Losas rotas y húmedas."],
    ["floor-dungeon-2", "Piso de mazmorra chico", "Losas rotas y húmedas.", { size: "large" }],
    ["floor-dirt", "Tierra", "Tierra apisonada.", { color: WOOD }],
    ["floor-grass", "Pasto", "Pasto corto.", { color: LEAF }],
    ["floor-sand", "Arena", "Arena con ondas.", { color: GOLD }],
    ["floor-path", "Sendero", "Un camino de tierra entre el pasto.", { color: WOOD }],
    ["floor-path-cross", "Cruce de senderos", "Dos caminos de tierra que se cruzan.", { color: WOOD }],
    ["floor-water", "Agua", "Agua honda y mansa.", { color: BLUE }],
    ["floor-water-2", "Agua, tramo chico", "Agua honda y mansa.", { size: "large", color: BLUE }],
  ]),
  category("walls", "Paredes y cercos", "building", { size: "large", color: STONE, emblem: "crate", fixed: true }, [
    ["wall-stone", "Pared de piedra", "Piedra firme."],
    ["wall-stone-1", "Pared de piedra corta", "Piedra firme.", { size: "medium" }],
    ["wall-stone-4", "Pared de piedra larga", "Piedra firme.", { size: "gargantuan" }],
    ["wall-plaster", "Pared con entramado", "Madera y revoque.", { color: CREAM }],
    ["wall-plaster-1", "Pared con entramado corta", "Madera y revoque.", { size: "medium", color: CREAM }],
    ["wall-plaster-4", "Pared con entramado larga", "Madera y revoque.", { size: "gargantuan", color: CREAM }],
    ["wall-wood", "Pared de troncos", "Troncos encastrados.", { color: WOOD }],
    ["wall-wood-1", "Pared de troncos corta", "Troncos encastrados.", { size: "medium", color: WOOD }],
    ["wall-wood-4", "Pared de troncos larga", "Troncos encastrados.", { size: "gargantuan", color: WOOD }],
    ["wall-ruined", "Pared en ruinas", "Lo que queda de una pared. Da media cobertura."],
    ["wall-cave", "Pared de cueva", "Roca viva."],
    ["palisade", "Empalizada", "Troncos con punta.", { color: WOOD }],
    ["fence", "Cerco", "Un cerco de madera.", { color: WOOD }],
    ["fence-iron", "Reja", "Una reja con puntas de lanza.", { color: IRON }],
    ["pillar-stone", "Pilar de piedra", "Un pilar para las esquinas.", { size: "medium" }],
    ["pillar-wood", "Pilar de madera", "Un poste para las esquinas.", { size: "medium", color: WOOD }],
  ]),
  category("doors", "Puertas y ventanas", "building", { size: "medium", color: WOOD, emblem: "crate", fixed: true }, [
    ["door-stone", "Puerta en piedra", "Una puerta de madera con herrajes."],
    ["door-stone-open", "Puerta abierta en piedra", "La puerta quedó abierta."],
    ["door-plaster", "Puerta con entramado", "Una puerta pintada.", { color: "#6a4a2f" }],
    ["door-plaster-open", "Puerta abierta con entramado", "La puerta quedó abierta.", { color: "#6a4a2f" }],
    ["door-wood", "Puerta en troncos", "Una puerta de tablones."],
    ["door-wood-open", "Puerta abierta en troncos", "La puerta quedó abierta."],
    ["door-double", "Puerta doble", "Dos hojas pesadas con clavos de hierro.", { size: "large" }],
    ["door-double-open", "Puerta doble abierta", "Las dos hojas quedaron abiertas.", { size: "large" }],
    ["door-iron", "Puerta de hierro", "Una puerta con una mirilla.", { color: IRON, gmNotes: "CA 19, 27 PG. Cerrada: Juego de manos CD 17." }],
    ["door-iron-open", "Puerta de hierro abierta", "La puerta quedó abierta.", { color: IRON }],
    ["portcullis", "Rastrillo", "Una reja que baja del techo.", { size: "large", color: IRON, gmNotes: "Fuerza CD 20 para levantarlo." }],
    ["portcullis-open", "Rastrillo levantado", "Las puntas asoman desde el techo.", { size: "large", color: IRON }],
    ["bars", "Barrotes", "La puerta de una celda.", { color: IRON }],
    ["bars-open", "Celda abierta", "Alguien dejó abierta la reja.", { color: IRON }],
    ["window-stone", "Ventana en piedra", "Una ventana con vitral.", { color: BLUE }],
    ["window-plaster", "Ventana con entramado", "Una ventana de vidrios chicos.", { color: CREAM }],
    ["window-wood", "Ventana en troncos", "Una ventana con postigos."],
    ["arch", "Arco", "Un arco de piedra sin puerta.", { size: "large", color: STONE }],
  ]),
];

export const PROPS: readonly Prop[] = PROP_CATEGORIES.flatMap(({ props }) => props);
