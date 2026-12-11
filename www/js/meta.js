// Sabit veriler: sure adları, özel günler, günün ayeti listesi, şehirler, hafızlar
window.META = {
  sureler: ["Fâtiha","Bakara","Âl-i İmrân","Nisâ","Mâide","En'âm","A'râf","Enfâl","Tevbe","Yûnus","Hûd","Yûsuf","Ra'd","İbrâhîm","Hicr","Nahl","İsrâ","Kehf","Meryem","Tâhâ","Enbiyâ","Hac","Mü'minûn","Nûr","Furkân","Şuarâ","Neml","Kasas","Ankebût","Rûm","Lokmân","Secde","Ahzâb","Sebe'","Fâtır","Yâsîn","Sâffât","Sâd","Zümer","Mü'min","Fussilet","Şûrâ","Zuhruf","Duhân","Câsiye","Ahkâf","Muhammed","Fetih","Hucurât","Kâf","Zâriyât","Tûr","Necm","Kamer","Rahmân","Vâkıa","Hadîd","Mücâdele","Haşr","Mümtehine","Saf","Cuma","Münâfikûn","Teğâbün","Talâk","Tahrîm","Mülk","Kalem","Hâkka","Meâric","Nûh","Cin","Müzzemmil","Müddessir","Kıyâme","İnsân","Mürselât","Nebe'","Nâziât","Abese","Tekvîr","İnfitâr","Mutaffifîn","İnşikâk","Bürûc","Târık","A'lâ","Gâşiye","Fecr","Beled","Şems","Leyl","Duhâ","İnşirâh","Tîn","Alak","Kadir","Beyyine","Zilzâl","Âdiyât","Kâria","Tekâsür","Asr","Hümeze","Fîl","Kureyş","Mâûn","Kevser","Kâfirûn","Nasr","Tebbet","İhlâs","Felak","Nâs"],

  hicriAylar: ["Muharrem","Safer","Rebiülevvel","Rebiülahir","Cemaziyelevvel","Cemaziyelahir","Recep","Şaban","Ramazan","Şevval","Zilkade","Zilhicce"],

  // m: hicri ay, d: hicri gün; gece: true ise o günün akşamı (kandil gecesi)
  // yonelme: "X'a 3 gün var" cümlesindeki hali
  gunler: [
    { id: "ucaylar", ad: "Üç Aylar", yon: "Üç Aylar'a", m: 7, d: 1 },
    { id: "regaip", ad: "Regaip Kandili", yon: "Regaip Kandili'ne", ozel: "regaip", gece: true },
    { id: "mirac", ad: "Miraç Kandili", yon: "Miraç Kandili'ne", m: 7, d: 26, gece: true },
    { id: "berat", ad: "Berat Kandili", yon: "Berat Kandili'ne", m: 8, d: 14, gece: true },
    { id: "ramazan", ad: "Ramazan", yon: "Ramazan'a", m: 9, d: 1, bugun: "Ramazan'ın ilk günü" },
    { id: "kadir", ad: "Kadir Gecesi", yon: "Kadir Gecesi'ne", m: 9, d: 26, gece: true },
    { id: "rbayram", ad: "Ramazan Bayramı", yon: "Ramazan Bayramı'na", m: 10, d: 1 },
    { id: "arefe", ad: "Kurban Bayramı Arefesi", yon: "Arefe'ye", m: 12, d: 9 },
    { id: "kbayram", ad: "Kurban Bayramı", yon: "Kurban Bayramı'na", m: 12, d: 10 },
    { id: "hicri", ad: "Hicri Yılbaşı", yon: "Hicri Yılbaşı'na", m: 1, d: 1 },
    { id: "asure", ad: "Aşure Günü", yon: "Aşure Günü'ne", m: 1, d: 10 },
    { id: "mevlid", ad: "Mevlid Kandili", yon: "Mevlid Kandili'ne", m: 3, d: 11, gece: true }
  ],

  // Günün ayeti için seçilmiş ayetler [sure, ayet]
  gununAyeti: [[2,152],[2,153],[2,186],[2,286],[3,139],[3,159],[3,173],[13,28],[94,5],[94,6],[65,3],[39,53],[14,7],[40,60],[2,45],[93,5],[16,97],[29,69],[20,114],[49,13],[2,255],[3,8],[21,87],[25,63],[28,24],[7,23],[2,201],[59,22],[17,24],[31,17],[3,191],[8,46],[33,41],[57,4],[64,11],[11,88],[12,87],[50,16],[55,13],[67,2]],

  hafizlar: [
    { id: "ar.alafasy", ad: "Mişari Raşid el-Afasi", not: "Kuveyt, akıcı ve duygulu" },
    { id: "ar.abdulbasitmurattal", ad: "Abdulbasit Abdussamed", not: "Mısır, murattal" },
    { id: "ar.abdurrahmaansudais", ad: "Abdurrahman es-Sudeys", not: "Mescid-i Haram imamı" },
    { id: "ar.husary", ad: "Mahmud Halil el-Husari", not: "Mısır, ağır ve tecvitli" },
    { id: "ar.minshawi", ad: "Muhammed Sıddık el-Minşavi", not: "Mısır, murattal" }
  ],

  // [ad, enlem, boylam, saat dilimi]
  sehirler: [
    ["Adana",37.00,35.32],["Adıyaman",37.76,38.28],["Afyonkarahisar",38.76,30.54],["Ağrı",39.72,43.05],["Aksaray",38.37,34.03],["Amasya",40.65,35.83],["Ankara",39.93,32.86],["Antalya",36.89,30.71],["Ardahan",41.11,42.70],["Artvin",41.18,41.82],["Aydın",37.85,27.84],
    ["Balıkesir",39.65,27.89],["Bartın",41.63,32.34],["Batman",37.88,41.13],["Bayburt",40.26,40.23],["Bilecik",40.14,29.98],["Bingöl",38.88,40.50],["Bitlis",38.40,42.11],["Bolu",40.74,31.61],["Burdur",37.72,30.29],["Bursa",40.18,29.06],
    ["Çanakkale",40.15,26.41],["Çankırı",40.60,33.62],["Çorum",40.55,34.96],["Denizli",37.78,29.09],["Diyarbakır",37.91,40.24],["Düzce",40.84,31.16],["Edirne",41.68,26.56],["Elazığ",38.68,39.22],["Erzincan",39.75,39.49],["Erzurum",39.90,41.27],["Eskişehir",39.78,30.52],
    ["Gaziantep",37.07,37.38],["Giresun",40.91,38.39],["Gümüşhane",40.46,39.48],["Hakkari",37.58,43.74],["Hatay",36.20,36.16],["Iğdır",39.92,44.05],["Isparta",37.76,30.55],["İstanbul",41.01,28.98],["İzmir",38.42,27.14],
    ["Kahramanmaraş",37.58,36.94],["Karabük",41.20,32.62],["Karaman",37.18,33.22],["Kars",40.60,43.10],["Kastamonu",41.38,33.78],["Kayseri",38.73,35.49],["Kırıkkale",39.85,33.51],["Kırklareli",41.74,27.23],["Kırşehir",39.15,34.16],["Kilis",36.72,37.12],["Kocaeli",40.77,29.92],["Konya",37.87,32.48],["Kütahya",39.42,29.98],
    ["Malatya",38.35,38.31],["Manisa",38.61,27.43],["Mardin",37.31,40.74],["Mersin",36.80,34.64],["Muğla",37.22,28.36],["Muş",38.74,41.49],["Nevşehir",38.62,34.71],["Niğde",37.97,34.68],["Ordu",40.98,37.88],["Osmaniye",37.07,36.25],
    ["Rize",41.02,40.52],["Sakarya",40.78,30.40],["Samsun",41.29,36.33],["Siirt",37.93,41.94],["Sinop",42.03,35.15],["Sivas",39.75,37.02],["Şanlıurfa",37.17,38.79],["Şırnak",37.52,42.46],
    ["Tekirdağ",40.98,27.51],["Tokat",40.31,36.55],["Trabzon",41.00,39.72],["Tunceli",39.11,39.55],["Uşak",38.68,29.41],["Van",38.49,43.38],["Yalova",40.66,29.27],["Yozgat",39.82,34.81],["Zonguldak",41.45,31.79],
    ["Mekke",21.42,39.83,"Asia/Riyadh"],["Medine",24.47,39.61,"Asia/Riyadh"],["Kudüs",31.78,35.23,"Asia/Jerusalem"],["Lefkoşa",35.19,33.36,"Asia/Nicosia"],["Bakü",40.41,49.87,"Asia/Baku"],
    ["Berlin",52.52,13.40,"Europe/Berlin"],["Köln",50.94,6.96,"Europe/Berlin"],["Münih",48.14,11.58,"Europe/Berlin"],["Amsterdam",52.37,4.90,"Europe/Amsterdam"],["Brüksel",50.85,4.35,"Europe/Brussels"],
    ["Paris",48.86,2.35,"Europe/Paris"],["Londra",51.51,-0.13,"Europe/London"],["Viyana",48.21,16.37,"Europe/Vienna"],["Zürih",47.38,8.54,"Europe/Zurich"],["Stockholm",59.33,18.07,"Europe/Stockholm"],
    ["Saraybosna",43.86,18.41,"Europe/Sarajevo"],["Üsküp",42.00,21.43,"Europe/Skopje"],["New York",40.71,-74.01,"America/New_York"]
  ]
};
