export const TEST_MODE = true;   // قبل النشر خليها false
export const PLAY_URL = "";      // حط رابط اللعبة على Google Play بعد النشر
export const AD_REWARD = 50;
type T3 = [string, string, string];
export type Item = { id: string; file: string; coins: number; usd: number; name: T3; ready?: boolean };

export const BIRDS: Item[] = [
  { id: "pigeon", file: "birds/pigeon.glb", coins: 0, usd: 0, name: ["حمامة", "Pigeon", "Pigeon"] },
  { id: "ostrich", file: "birds/ostrich.glb", coins: 0, usd: 0, name: ["نعامة", "Ostrich", "Autruche"] },
  { id: "goose", file: "birds/goose.glb", coins: 5000, usd: 0.99, name: ["إوزة", "Goose", "Oie"] },
  { id: "owl", file: "birds/owl.glb", coins: 7000, usd: 1.19, name: ["بومة", "Owl", "Hibou"] },
  { id: "crow1", file: "birds/crow1.glb", coins: 10000, usd: 1.7, name: ["غراب", "Crow", "Corbeau"] },
  { id: "crow2", file: "birds/crow2.glb", coins: 13000, usd: 2.21, name: ["غراب 2", "Crow II", "Corbeau II"] },
  { id: "parrot", file: "birds/parrot.glb", coins: 15000, usd: 2.55, name: ["ببغاء", "Parrot", "Perroquet"] },
  { id: "white_eagle", file: "birds/white_eagle.glb", coins: 17000, usd: 2.89, name: ["نسر أبيض", "White Eagle", "Aigle blanc"] },
  { id: "eagle", file: "birds/eagle.glb", coins: 20000, usd: 3.4, name: ["نسر", "Eagle", "Aigle"] },
  { id: "phoenix", file: "birds/missing", coins: 25000, usd: 3.9, name: ["عنقاء", "Phoenix", "Phénix"] },
  { id: "pegasus", file: "birds/pegasus.glb", coins: 30000, usd: 4.68, name: ["بيغاسوس", "Pegasus", "Pégase"] },
];

export const HOUSES: Item[] = [
  { id: "house_free", file: "nests/bird_house_2.glb", coins: 0, usd: 0, name: ["بيت صغير", "Small Birdhouse", "Petite cabane"] },
  { id: "house_post", file: "nests/birdhouse_post_66d6c1.glb", coins: 5000, usd: 0.9, name: ["بيت على عمود", "Post Birdhouse", "Cabane sur poteau"] },
  { id: "house_wood", file: "nests/bird_house_1.glb", coins: 10000, usd: 1.5, name: ["بيت خشبي", "Wooden Birdhouse", "Cabane en bois"] },
  { id: "nest", file: "nests/Nest.glb", coins: 15000, usd: 2.2, name: ["عش", "Nest", "Nid"] },
];

export const COIN_PACKS: { id: string; icon: string; usd: number; coins: number; name: T3 }[] = [
  { id: "bronze", icon: "🥉", usd: 0.99, coins: 5000, name: ["برونزية", "Bronze", "Bronze"] },
  { id: "silver", icon: "🥈", usd: 1.7, coins: 10000, name: ["فضية", "Silver", "Argent"] },
  { id: "gold", icon: "🥇", usd: 3.9, coins: 25000, name: ["ذهبية", "Gold", "Or"] },
  { id: "diamond", icon: "💎", usd: 6.9, coins: 50000, name: ["ألماس", "Diamond", "Diamant"] },
  { id: "legend", icon: "👑", usd: 12.9, coins: 100000, name: ["أسطورية", "Legendary", "Légendaire"] },
  { id: "royal", icon: "🏆", usd: 23.7, coins: 250000, name: ["ملكية", "Royal", "Royale"] },
];

export const SHOW_DONATE = true;   // اقفلها false في نسخة Google Play
export const DONATE_PAYPAL = "https://paypal.me/MohamedAhmedElhefny";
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
