export const TEST_MODE = false;   // قبل النشر خليها false
export const PLAY_URL = "";      // حط رابط اللعبة على Google Play بعد النشر
export const AD_REWARD = 50;
type T3 = string[];   // اسم بكل اللغات
export type Item = { id: string; file: string; coins: number; usd: number; name: T3; ready?: boolean; usdOnly?: boolean };

export const BIRDS: Item[] = [
  { id: "pigeon", file: "birds/pigeon.glb", coins: 0, usd: 0, name: ["حمامة", "Pigeon", "Pigeon", "鸽子", "Голубь", "Taube", "Piccione"] },
  { id: "ostrich1", file: "birds/ostrich1.glb", coins: 0, usd: 0, name: ["نعامة", "Ostrich", "Autruche", "鸵鸟", "Страус", "Strauß", "Struzzo"] },
  { id: "homing-pigeon", file: "birds/homing-pigeon.glb", coins: 2500, usd: 0.32, name: ["حمامة زاجل", "Homing Pigeon", "Pigeon voyageur", "信鸽", "Почтовый голубь", "Brieftaube", "Piccione viaggiatore"] },
  { id: "ostrich2", file: "birds/ostrich2.glb", coins: 5000, usd: 0.65, name: ["نعامة 2", "Ostrich II", "Autruche II", "鸵鸟二号", "Страус II", "Strauß II", "Struzzo II"] },
  { id: "sparrow", file: "birds/sparrow.glb", coins: 7000, usd: 0.9, name: ["عصفور", "Sparrow", "Moineau", "麻雀", "Воробей", "Spatz", "Passero"] },
  { id: "robin", file: "birds/robin.glb", coins: 10000, usd: 1.29, name: ["أبو الحناء", "Robin", "Rouge-gorge", "知更鸟", "Малиновка", "Rotkehlchen", "Pettirosso"] },
  { id: "crow", file: "birds/crow.glb", coins: 13000, usd: 1.69, name: ["غراب", "Crow", "Corbeau", "乌鸦", "Ворона", "Krähe", "Corvo"] },
  { id: "owl", file: "birds/owl.glb", coins: 15000, usd: 1.94, name: ["بومة", "Owl", "Hibou", "猫头鹰", "Сова", "Eule", "Gufo"] },
  { id: "kingfisher", file: "birds/kingfisher.glb", coins: 17000, usd: 2.19, name: ["رفراف", "Kingfisher", "Martin-pêcheur", "翠鸟", "Зимородок", "Eisvogel", "Martin pescatore"] },
  { id: "duck", file: "birds/duck.glb", coins: 20000, usd: 2.59, name: ["بطة", "Duck", "Canard", "鸭子", "Утка", "Ente", "Anatra"] },
  { id: "parrot", file: "birds/parrot.glb", coins: 25000, usd: 3.29, name: ["ببغاء", "Parrot", "Perroquet", "鹦鹉", "Попугай", "Papagei", "Pappagallo"] },
  { id: "falcon", file: "birds/falcon.glb", coins: 40000, usd: 5.59, name: ["صقر", "Falcon", "Faucon", "猎鹰", "Сокол", "Falke", "Falco"] },
  { id: "eagle", file: "birds/eagle.glb", coins: 45000, usd: 5.99, name: ["نسر", "Eagle", "Aigle", "老鹰", "Орёл", "Adler", "Aquila"] },
  { id: "dragon", file: "birds/dragon.glb", coins: 60000, usd: 7.99, name: ["تنين", "Dragon", "Dragon", "龙", "Дракон", "Drache", "Drago"], usdOnly: true },
];

export const HOUSES: Item[] = [
  { id: "bird-house", file: "nests/bird-house.glb", coins: 0, usd: 0, name: ["بيت طيور", "Bird House", "Nichoir", "鸟屋", "Скворечник", "Vogelhaus", "Casetta per uccelli"] },
  { id: "dragon-castle", file: "nests/dragon-castle.glb", coins: 0, usd: 0, name: ["قلعة التنين", "Dragon Castle", "Château du dragon", "龙堡", "Замок дракона", "Drachenburg", "Castello del drago"] },
  { id: "wooden-house", file: "nests/wooden-house.glb", coins: 2500, usd: 0.5, name: ["بيت خشبي", "Wooden House", "Maison en bois", "木屋", "Деревянный дом", "Holzhaus", "Casa di legno"] },
  { id: "timberwood-lodge", file: "nests/timberwood-lodge.glb", coins: 5000, usd: 0.9, name: ["كوخ الخشب", "Timberwood Lodge", "Chalet en bois", "林木小屋", "Лесная хижина", "Holzhütte", "Baita di legno"] },
  { id: "ironwood-nest", file: "nests/ironwood-nest.glb", coins: 9000, usd: 1.5, name: ["عش الحديد", "Ironwood Nest", "Nid d'ironwood", "铁木巢", "Гнездо из железного дерева", "Eisenholznest", "Nido di legno di ferro"] },
  { id: "sky-nest-tower", file: "nests/sky-nest-tower.glb", coins: 11500, usd: 1.9, name: ["برج عش السماء", "Sky Nest Tower", "Tour du nid céleste", "天空巢塔", "Башня небесного гнезда", "Himmelsnestturm", "Torre del nido celeste"] },
  { id: "starlight-perch", file: "nests/starlight-perch.glb", coins: 15000, usd: 2.5, name: ["مجثم ضوء النجوم", "Starlight Perch", "Perchoir stellaire", "星光栖木", "Звёздный насест", "Sternenlicht-Sitzstange", "Trespolo di luce stellare"] },
  { id: "bloodmoon-castle", file: "nests/bloodmoon-castle.glb", coins: 18500, usd: 3.1, name: ["قلعة القمر الدموي", "Bloodmoon Castle", "Château de la lune de sang", "血月城堡", "Замок кровавой луны", "Blutmond-Burg", "Castello della luna di sangue"], usdOnly: true },
  { id: "dreadfang-castle", file: "nests/dreadfang-castle.glb", coins: 21000, usd: 3.5, name: ["قلعة الناب المرعب", "Dreadfang Castle", "Château Dreadfang", "恐惧之牙城堡", "Замок Ужасного Клыка", "Schreckenszahn-Burg", "Castello della zanna terribile"], usdOnly: true },
  { id: "darkflame-castle", file: "nests/darkflame-castle.glb", coins: 23500, usd: 3.9, name: ["قلعة اللهب الأسود", "Darkflame Castle", "Château de la flamme noire", "暗焰城堡", "Замок тёмного пламени", "Dunkelflammen-Burg", "Castello della fiamma oscura"], usdOnly: true },
];

export const COIN_PACKS: { id: string; icon: string; usd: number; coins: number; name: T3 }[] = [
  { id: "bronze", icon: "🥉", usd: 0.99, coins: 5000, name: ["برونزية", "Bronze", "Bronze", "青铜", "Бронза", "Bronze", "Bronzo"] },
  { id: "silver", icon: "🥈", usd: 1.7, coins: 10000, name: ["فضية", "Silver", "Argent", "白银", "Серебро", "Silber", "Argento"] },
  { id: "gold", icon: "🥇", usd: 3.9, coins: 25000, name: ["ذهبية", "Gold", "Or", "黄金", "Золото", "Gold", "Oro"] },
  { id: "diamond", icon: "💎", usd: 6.9, coins: 50000, name: ["ألماس", "Diamond", "Diamant", "钻石", "Алмаз", "Diamant", "Diamante"] },
  { id: "legend", icon: "👑", usd: 12.9, coins: 100000, name: ["أسطورية", "Legendary", "Légendaire", "传奇", "Легендарный", "Legendär", "Leggendario"] },
  { id: "royal", icon: "🏆", usd: 23.7, coins: 250000, name: ["ملكية", "Royal", "Royale", "皇家", "Королевский", "Königlich", "Reale"] },
];

export const SHOW_DONATE = true;   // اقفلها false في نسخة Google Play
export const DONATE_PAYPAL_LINKS = [
  { label: "PayPal 1", url: "https://www.paypal.com/ncp/payment/89VZT47HYDWCL" },
  { label: "PayPal 2", url: "https://www.paypal.com/ncp/payment/XYRGJ37TK7Y6A" },
  { label: "PayPal.me", url: "https://paypal.me/birdexpress0" },
];
export const DONATE_CRYPTO: Array<{ name: string; net: string; addr: string }> = [
  { name: "Binance", net: "Pay ID", addr: "80628929" },
  { name: "USDT", net: "BEP20", addr: "0x50Dc2B5EC94042Fa9C446089a46f52c897d477aB" },
  { name: "USDT", net: "ERC20", addr: "0x50Dc2B5EC94042Fa9C446089a46f52c897d477aB" },
  { name: "USDT", net: "TRON", addr: "TP6Ypj8skbL3pT9qXALi6FVDxQvfNRvysk" },
  { name: "USDC", net: "BEP20", addr: "0x50Dc2B5EC94042Fa9C446089a46f52c897d477aB" },
  { name: "USDC", net: "ERC20", addr: "0x50Dc2B5EC94042Fa9C446089a46f52c897d477aB" },
  { name: "BNB", net: "BEP20", addr: "0x50Dc2B5EC94042Fa9C446089a46f52c897d477aB" },
  { name: "BTC", net: "BTC", addr: "bc1qs93rwm26d3xjwwy6yynwvlv4n8g5gngagn966m" },
  { name: "ETH", net: "ERC20", addr: "0x50Dc2B5EC94042Fa9C446089a46f52c897d477aB" },
  { name: "SOL", net: "SOL", addr: "CK2G6bWV7skjv3zzCEzWyZNia1ZdgD5kSSgjq48KPNoW" },
];

// للتجربة: كل الطيور والبيوت مفتوحة في المتجر (اقفلها false قبل النشر)
export const UNLOCK_ALL = false;
