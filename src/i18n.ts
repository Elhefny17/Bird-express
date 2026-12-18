export type Lang = "ar" | "en" | "fr" | "zh" | "ru" | "de" | "it";
export const LANGS: { id: Lang; name: string }[] = [
  { id: "ar", name: "العربية" }, { id: "en", name: "English" }, { id: "fr", name: "Français" },
  { id: "zh", name: "中文" }, { id: "ru", name: "Русский" }, { id: "de", name: "Deutsch" }, { id: "it", name: "Italiano" },
];
// الترتيب: ar, en, fr, zh, ru, de, it
const S: Record<string, string[]> = {
  start: ["ابدأ", "Start", "Démarrer", "开始", "Старт", "Start", "Inizia"],
  rate: ["قيّمنا", "Rate us", "Évaluer", "给我们评分", "Оценить", "Bewerten", "Valutaci"],
  store: ["المتجر", "Store", "Boutique", "商店", "Магазин", "Shop", "Negozio"],
  birds: ["الطيور", "Birds", "Oiseaux", "鸟类", "Птицы", "Vögel", "Uccelli"],
  house: ["البيت", "House", "Maison", "房屋", "Дом", "Haus", "Casa"],
  buyCoins: ["شراء عملات", "Buy Coins", "Acheter des pièces", "购买金币", "Купить монеты", "Münzen kaufen", "Compra monete"],
  watchAd: ["مشاهدة إعلان", "Watch Ad", "Voir une pub", "观看广告", "Смотреть рекламу", "Werbung ansehen", "Guarda un annuncio"],
  free: ["مجاني", "Free", "Gratuit", "免费", "Бесплатно", "Kostenlos", "Gratis"],
  select: ["اختيار", "Select", "Choisir", "选择", "Выбрать", "Wählen", "Seleziona"],
  selected: ["مُختار", "Selected", "Choisi", "已选择", "Выбрано", "Gewählt", "Selezionato"],
  buy: ["شراء", "Buy", "Acheter", "购买", "Купить", "Kaufen", "Acquista"],
  notEnough: ["عملات غير كافية", "Not enough coins", "Pas assez de pièces", "金币不足", "Недостаточно монет", "Nicht genug Münzen", "Monete insufficienti"],
  soon: ["قريبًا", "Coming soon", "Bientôt", "即将推出", "Скоро", "Demnächst", "Prossimamente"],
  bought: ["تم الشراء ✔", "Purchased ✔", "Acheté ✔", "购买成功 ✔", "Куплено ✔", "Gekauft ✔", "Acquistato ✔"],
  testBought: ["تجريبي: تم مجانًا ✔", "Test: given free ✔", "Test : offert ✔", "测试：免费获得 ✔", "Тест: бесплатно ✔", "Test: gratis ✔", "Test: gratis ✔"],
  testNote: ["وضع تجريبي: الدفع والإعلانات وهمية", "Test mode: payments and ads are fake", "Mode test : paiements et pubs factices", "测试模式：支付和广告均为模拟", "Тестовый режим: платежи и реклама ненастоящие", "Testmodus: Zahlungen und Werbung sind simuliert", "Modalità test: pagamenti e annunci simulati"],
  adWait: ["جاري تشغيل الإعلان...", "Playing ad...", "Pub en cours...", "正在播放广告...", "Реклама идёт...", "Werbung läuft...", "Annuncio in corso..."],
  reward: ["+50 عملة", "+50 coins", "+50 pièces", "+50 金币", "+50 монет", "+50 Münzen", "+50 monete"],
  coffee: ["دعم المطوّر ❤️", "Support the developer ❤️", "Soutenir le développeur ❤️", "支持开发者 ❤️", "Поддержать разработчика ❤️", "Entwickler unterstützen ❤️", "Supporta lo sviluppatore ❤️"],
  supportMsg: [
`❤️ يمكنك دعم تطوير اللعبة للوصول إلى مستويات أفضل، والمساهمة مهما كان حجم دعمك في تحقيق حلم كبير!

💰 هدفنا تحقيق نجاح 500 مليون دولار!

🤫 هل تعلم أن صاحب هذه اللعبة ينتمي إلى عالم مختلف تمامًا عن عالم البرمجة؟! لكنه قرر خوض مغامرة غير متوقعة، وخصص جزءًا كبيرًا من وقته وجهده لبناء هذا العالم من الصفر!

👀 فمن تتوقع أن يكون؟ هل هو شخص شاهدته من قبل؟ هل تعرف اسمه؟ ربما عندما تُكشف هويته ستقول: مستحيل! لم أكن أتوقع ذلك أبدًا!

🚀 وعندما نحقق النجاح، سيظهر صاحب اللعبة بنفسه عبر حساباته الرسمية على مواقع التواصل الاجتماعي، ليكشف عن هويته ويحكي لكم القصة كاملة!

💫 تذكّر أن كل مساهمة، مهما كانت صغيرة، تقرّبنا خطوة من تحقيق هذا الهدف!`,
`❤️ You can support the development of this game and help it reach greater heights. Every contribution, no matter how small, brings us closer to achieving a big dream!

💰 Our goal is to achieve $500 million in success!

🤫 Did you know that the creator of this game comes from a world completely different from programming?! Yet, he decided to embark on an unexpected adventure, dedicating a large part of his time and effort to building this world from scratch!

👀 So, who do you think he is? Is he someone you have seen before? Do you know his name? Perhaps when his identity is revealed, you will say: Impossible! I never expected that!

🚀 When we achieve success, the creator of the game will personally appear through his official social media accounts to reveal his identity and tell you the whole story!

💫 Remember, every contribution, no matter how small, brings us one step closer to achieving this goal!`,
`❤️ Vous pouvez soutenir le développement du jeu et l'aider à atteindre de nouveaux sommets. Chaque contribution, quelle que soit son importance, nous rapproche d'un grand rêve !

💰 Notre objectif est d'atteindre un succès de 500 millions de dollars !

🤫 Saviez-vous que le créateur de ce jeu vient d'un univers totalement différent de celui de la programmation ?! Pourtant, il a décidé de se lancer dans une aventure inattendue et de consacrer une grande partie de son temps et de ses efforts à construire cet univers à partir de zéro !

👀 Alors, qui pensez-vous qu'il est ? Est-ce quelqu'un que vous avez déjà vu ? Connaissez-vous son nom ? Peut-être que lorsque son identité sera révélée, vous direz : Impossible ! Je ne m'y attendais pas du tout !

🚀 Lorsque nous aurons réussi, le créateur du jeu apparaîtra personnellement sur ses comptes officiels de réseaux sociaux pour révéler son identité et vous raconter toute l'histoire !

💫 N'oubliez pas que chaque contribution, même petite, nous rapproche un peu plus de cet objectif !`,
`❤️ 您可以支持游戏的开发，帮助它迈向更高的水平。无论支持多少，每一份贡献都能让我们离一个伟大的梦想更近一步！

💰 我们的目标是取得 5 亿美元的成功！

🤫 您知道吗？这款游戏的创作者来自一个与编程完全不同的领域！但他决定踏上一段意想不到的冒险，投入大量时间和精力，从零开始打造这个世界！

👀 那么，您觉得他是谁呢？是您曾经见过的人吗？您知道他的名字吗？也许当他的身份揭晓时，您会惊讶地说：不可能！我完全没想到！

🚀 当我们取得成功时，游戏创作者将亲自在他的官方社交媒体账号上亮相，公开自己的身份，并向大家讲述完整的故事！

💫 请记住，无论贡献大小，每一份支持都让我们离这个目标更近一步！`,
`❤️ Вы можете поддержать развитие игры и помочь ей достичь новых высот. Любой вклад, каким бы маленьким он ни был, приближает нас к осуществлению большой мечты!

💰 Наша цель — добиться успеха на 500 миллионов долларов!

🤫 Знаете ли вы, что создатель этой игры пришёл из совершенно другого мира, не связанного с программированием?! Но он решил отправиться в неожиданное приключение и посвятил значительную часть своего времени и сил созданию этого мира с нуля!

👀 Как вы думаете, кто он? Это человек, которого вы уже где-то видели? Знаете ли вы его имя? Возможно, когда его личность раскроется, вы скажете: Невозможно! Я даже не мог этого представить!

🚀 Когда мы добьёмся успеха, создатель игры лично появится в своих официальных аккаунтах в социальных сетях, раскроет свою личность и расскажет вам всю историю!

💫 Помните: каждый вклад, даже самый небольшой, приближает нас к этой цели!`,
`❤️ Du kannst die Entwicklung des Spiels unterstützen und ihm helfen, neue Höhen zu erreichen. Jeder Beitrag, ganz gleich wie klein, bringt uns unserem großen Traum ein Stück näher!

💰 Unser Ziel ist es, einen Erfolg von 500 Millionen US-Dollar zu erreichen!

🤫 Wusstest du, dass der Entwickler dieses Spiels aus einer völlig anderen Welt als der Programmierung kommt?! Trotzdem hat er sich auf ein unerwartetes Abenteuer eingelassen und einen großen Teil seiner Zeit und Energie darauf verwendet, diese Welt von Grund auf aufzubauen!

👀 Wer könnte er deiner Meinung nach sein? Ist es jemand, den du schon einmal gesehen hast? Kennst du seinen Namen? Vielleicht wirst du bei der Enthüllung seiner Identität sagen: Unmöglich! Damit hätte ich niemals gerechnet!

🚀 Wenn wir erfolgreich sind, wird der Entwickler des Spiels persönlich auf seinen offiziellen Social-Media-Konten erscheinen, seine Identität enthüllen und euch die ganze Geschichte erzählen!

💫 Denk daran: Jeder Beitrag, egal wie klein, bringt uns diesem Ziel einen Schritt näher!`,
`❤️ Puoi sostenere lo sviluppo del gioco e aiutarlo a raggiungere livelli sempre più alti. Ogni contributo, indipendentemente dal suo importo, ci avvicina a realizzare un grande sogno!

💰 Il nostro obiettivo è raggiungere un successo da 500 milioni di dollari!

🤫 Sapevi che il creatore di questo gioco proviene da un mondo completamente diverso da quello della programmazione?! Eppure ha deciso di intraprendere un'avventura inaspettata, dedicando gran parte del suo tempo e delle sue energie a costruire questo mondo da zero!

👀 Chi pensi che sia? È una persona che hai già visto? Conosci il suo nome? Forse, quando la sua identità verrà rivelata, dirai: Impossibile! Non me lo sarei mai aspettato!

🚀 Quando raggiungeremo il successo, il creatore del gioco apparirà personalmente sui suoi account ufficiali dei social media per rivelare la sua identità e raccontarvi tutta la storia!

💫 Ricorda: ogni contributo, anche il più piccolo, ci avvicina di un passo a questo obiettivo!`
  ],
  copy: ["نسخ", "Copy", "Copier", "复制", "Копировать", "Kopieren", "Copia"],
  copied: ["تم النسخ ✔", "Copied ✔", "Copié ✔", "已复制 ✔", "Скопировано ✔", "Kopiert ✔", "Copiato ✔"],
};
const IDX: Record<Lang, number> = { ar: 0, en: 1, fr: 2, zh: 3, ru: 4, de: 5, it: 6 };
let lang: Lang = "ar";
try {
  const v = localStorage.getItem("skytaxi_lang");
  if (v && v in IDX) lang = v as Lang;
} catch (_) { /* ignore */ }
export function t(k: string): string { const a = S[k]; return a ? (a[IDX[lang]] || a[1]) : k; }
export function tr(a: string[]): string { return a[IDX[lang]] || a[1] || a[0]; }
export function getLang(): Lang { return lang; }
export function setLang(l: Lang) {
  lang = l;
  try { localStorage.setItem("skytaxi_lang", l); } catch (_) { /* ignore */ }
}
