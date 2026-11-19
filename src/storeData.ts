export const TEST_MODE = true;   // قبل النشر خليها false
export const PLAY_URL = "";      // حط رابط اللعبة على Google Play بعد النشر
export const AD_REWARD = 50;
type T3 = [string, string, string];
export type Item = { id: string; file: string; coins: number; usd: number; name: T3; ready?: boolean };

export const BIRDS: Item[] = [
  { id: "pigeon", file: "birds/pigeon-base.glb", coins: 0, usd: 0, name: ["حمامة", "Pigeon", "Pigeon"] },
  { id: "sparrow", ready: false, file: "birds/Bird_Sparrow_01.glb", coins: 5000, usd: 0.9, name: ["عصفور", "Sparrow", "Moineau"] },
  { id: "chicken_brown", ready: false, file: "birds/Bird_Chicken_Brown_01.glb", coins: 7000, usd: 1.05, name: ["فرخة بنية", "Brown Chicken", "Poule brune"] },
  { id: "chicken_white", ready: false, file: "birds/Bird_Chicken_White_01.glb", coins: 8000, usd: 1.2, name: ["فرخة بيضاء", "White Chicken", "Poule blanche"] },
  { id: "duck_female", ready: false, file: "birds/Bird_Duck_Female_01.glb", coins: 10000, usd: 1.5, name: ["بطة", "Duck", "Cane"] },
  { id: "duck_male", ready: false, file: "birds/Bird_Duck_Male_01.glb", coins: 13000, usd: 1.85, name: ["بط ذكر", "Drake", "Canard"] },
  { id: "little_bird", ready: false, file: "birds/low-poly-bird.glb", coins: 15000, usd: 2.2, name: ["عصفور صغير", "Little Bird", "Petit oiseau"] },
  { id: "parrot", ready: false, file: "birds/low-poly-parrot.glb", coins: 20000, usd: 2.79, name: ["ببغاء", "Parrot", "Perroquet"] },
  { id: "crow", file: "birds/crow-base.glb", coins: 23000, usd: 3.19, name: ["غراب", "Crow", "Corbeau"] },
  { id: "owl", file: "birds/owl_base.glb", coins: 25000, usd: 3.49, name: ["بومة", "Owl", "Hibou"] },
  { id: "eagle", file: "birds/animated_eagle.glb", coins: 27000, usd: 3.59, name: ["نسر", "Eagle", "Aigle"] },
  { id: "white_eagle", file: "birds/white_eagle_animation_fast_fly.glb", coins: 30000, usd: 3.99, name: ["نسر أبيض", "White Eagle", "Aigle blanc"] },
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
