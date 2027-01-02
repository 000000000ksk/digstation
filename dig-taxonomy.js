/* =========================================================
   DIGSTATION & LINER BOOTH v2.0 — Shared Taxonomy & Helpers
   18 Subgenres, Sonic 5D Vector, INDIE Q, BPM, LUFS & ZINE
   ========================================================= */

const SUBGENRE_PROFILES = {
  "MATH ROCK / POST-ROCK": {
    vec: [0.68, 0.56, 0.42, 0.94, 0.62],
    adj: ["SHOEGAZE / DREAM POP", "J-INDIE / ALT-ROCK", "INDIE ROCK / POST-PUNK", "JAZZ / NEO-SOUL", "ELECTRONICA / IDM"],
    artists: ["toe","lite","tricot","mouse on the keys","jizue","fox capture plan","toconoma","nabowa","te'","mono","envy","world's end girlfriend","宇宙コンビニ","jyocho","elephant gym","大象體操","american football","covet","ttng","chon","polyphia","don caballero","battles","explosions in the sky","mogwai","sigur ros","godspeed you","tortoise","the album leaf","toe.","regina","sokoninaru","そこに鳴る","mudy on the 昨晩","cinema staff","people in the box","the cabs","österreich","osterreich"],
    kw: ["math rock","post-rock","post rock","instrumental rock","マスロック","ポストロック","変拍子"]
  },
  "SHOEGAZE / DREAM POP": {
    vec: [0.52, 0.44, 0.34, 0.66, 0.42],
    adj: ["MATH ROCK / POST-ROCK", "J-INDIE / ALT-ROCK", "INDIE ROCK / POST-PUNK", "ART POP / CHAMBER", "ELECTRONICA / IDM"],
    artists: ["羊文学","きのこ帝国","for tracy hide","for tracy hyde","kurayamisaka","downt","my dead girlfriend","死んだ僕の彼女","スーパーカー","supercar","揺らぎ","yuragi","pasteboard","tokyo shoegazer","hartfield","cattle","luminous orange","clams","my bloody valentine","slowdive","ride","lush","cocteau twins","beach house","alvvays","diiv","nothing","whirr","parannoul","asian glow","julie","sweet trip","candy claws","men i trust","cigarettes after sex","mazzy star"],
    kw: ["shoegaze","dream pop","dreampop","シューゲイザー","ドリームポップ","ノイズポップ"]
  },
  "J-INDIE / ALT-ROCK": {
    vec: [0.66, 0.60, 0.38, 0.64, 0.64],
    adj: ["SHOEGAZE / DREAM POP", "MATH ROCK / POST-ROCK", "CITY POP / SHIBUYA-KEI", "ART POP / CHAMBER", "INDIE ROCK / POST-PUNK"],
    artists: ["サカナクション","sakanaction","ナンバーガール","number girl","zazen boys","くるり","quruli","踊ってばかりの国","betcover","カネコアヤノ","折坂悠太","青葉市子","君島大空","never young beach","yogee new waves","ミツメ","mitsume","シャムキャッツ","homecomings","DYGL","tempalay","aaamyyy","chilli beans","リーガルリリー","hump back","チャットモンチー","andymori","小山田壮平","銀杏boyz","峯田和伸","スピッツ","spitz","フジファブリック","相対性理論","やくしまるえつこ","ゲスの極み乙女","indigo la end","礼賛","yonawo","tendre","breimen","vaundy","藤井風","king gnu","millennium parade","kururi","the pillows","bloodthirsty butchers","eastern youth","魚喃キリコ","group_inou","ogre you asshole","坂本慎太郎","ゆらゆら帝国","フィッシュマンズ","fishmans","ハナレグミ","クラムボン","clammbon","サニーデイ・サービス","曽我部恵一","スカート","澤部渡","柴田聡子","中村佳穂","崎山蒼志","長谷川白紙","諭吉佳作/men","haru nemuri","春ねむり","gezan","マヒトゥ・ザ・ピーポー","おとぼけビ～バ～","chai","toddle","bloodthirsty"],
    kw: ["j-indie","indie rock","オルタナ","インディー","下北沢","邦ロック","alternative"]
  },
  "INDIE ROCK / POST-PUNK": {
    vec: [0.72, 0.52, 0.34, 0.62, 0.60],
    adj: ["J-INDIE / ALT-ROCK", "SHOEGAZE / DREAM POP", "MATH ROCK / POST-ROCK", "ART POP / CHAMBER", "GARAGE / PUNK"],
    artists: ["arctic monkeys","the strokes","radiohead","the smile","vampire weekend","tame impala","pond","phoenix","two door cinema club","bloc party","interpol","fontaines d.c.","idles","squid","black midi","black country, new road","wet leg","geese","parquet courts","mac demarco","king krule","mitski","phoebe bridgers","japanese breakfast","soccer mommy","snail mail","big thief","adrianne lenker","faye webster","clairo","beabadoobee","steve lacy","khruangbin","unknown mortal orchestra","crumble","crumb","mild high club","homeshake","tv girl","mgmt","gorillaz","blur","pulp","oasis","the smiths","joy division","new order","talking heads","television","pavement","pixies","sonic youth","dinosaur jr","yo la tengo","wilco","modest mouse","arcade fire","the national","car seat headrest"],
    kw: ["post-punk","indie","britpop","shoegaze","slacker","lo-fi rock","garage"]
  },
  "VOCALOID": {
    vec: [0.78, 0.78, 0.12, 0.74, 0.70],
    adj: ["NET-POP / J-ROCK", "ART POP / CHAMBER", "ELECTRONICA / IDM", "SYNTH-POP / NEW WAVE", "ANIME / GAME"],
    artists: ["初音ミク","hatsune miku","deco*27","ピノキオピー","pinocchiop","稲葉曇","inabakumori","いよわ","iyowa","きくお","kikuo","wowaka","ハチ","じん","doriko","40mp","neru","n-buna","バルーン","kanaria","syudou","煮ル果実","ツミキ","原口沙輔","sasuke haraguchi","r-906","ぬゆり","sasakure.uk","有形ランペッジ","みきとp","ゆよゆっぺ","ゆうゆ","黒うさ","samfree","mitchie m","giga","teddyloid","重音テト","鏡音リン","鏡音レン","巡音ルカ","flower","可不","星界","ずんだもん","v flower","足立レイ","サツキ","カンザキイオリ","aqu3ra","orangestar","marasy","まらしぃ","ナユタン星人","かいりきベア","柊キライ","柊マグネタイト","chinozo","ayase","r-906","monaca:factory"],
    kw: ["vocaloid","ボカロ","初音ミク","hatsune miku","鏡音リン","鏡音レン","巡音ルカ","可不","重音テト","足立レイ","synthesizer v","utau","cevio","v flower","miku expo","mikunopolis"]
  },
  "NET-POP / J-ROCK": {
    vec: [0.74, 0.72, 0.24, 0.66, 0.72],
    adj: ["J-INDIE / ALT-ROCK", "VOCALOID", "ART POP / CHAMBER", "ANIME / GAME", "J-POP"],
    artists: ["ヨルシカ","yorushika","ずっと真夜中でいいのに","zutomayo","yoasobi","米津玄師","kenshi yonezu","ado","eve","須田景凪","keina suda","キタニタツヤ","tatsuya kitani","なとり","natori","tuki.","imase","vaundy","藤井風","king gnu","millennium parade","nomelon nolemon","lanndo","yama","美波","minami","ツユ","tuyu","まふまふ","そらる","reol","daoko","秋山黄色","神山羊","john","tooboe","jon-yakitory","星街すいせい","suisei","supercell","ryo","egoist"],
    kw: ["net-pop","ネットポップ","歌い手"]
  },
  "CITY POP / SHIBUYA-KEI": {
    vec: [0.54, 0.74, 0.44, 0.64, 0.80],
    adj: ["JAZZ / NEO-SOUL", "J-INDIE / ALT-ROCK", "R&B / GROOVE", "SYNTH-POP / NEW WAVE", "ART POP / CHAMBER"],
    artists: ["山下達郎","竹内まりや","大貫妙子","大瀧詠一","細野晴臣","高橋幸宏","松原みき","杏里","角松敏生","菊池桃子","中原めいこ","間宮貴子","吉田美奈子","佐藤博","今井美樹","杉山清貴","オメガトライブ","lamp","kirinji","キリンジ","堀込泰行","堀込高樹","cero","cornelius","小山田圭吾","flipper's guitar","フリッパーズ・ギター","pizzicato five","ピチカート・ファイヴ","小沢健二","original love","田島貴男","カヒミ・カリィ","cymbals","土岐麻子","paris match","流線形","クニモンド瀧口","一十Qg","一十三十一","ナツ・サマー","lucy van pelt","ginger root","mei ehara","カクバリズム","思い出野郎aチーム","your song is good","スカート"],
    kw: ["city pop","シティポップ","shibuya-kei","渋谷系","aor","boogie","light mellow"]
  },
  "JAZZ / NEO-SOUL": {
    vec: [0.48, 0.56, 0.62, 0.86, 0.84],
    adj: ["CITY POP / SHIBUYA-KEI", "ALT-HIPHOP / BEATS", "R&B / GROOVE", "MATH ROCK / POST-ROCK", "ELECTRONICA / IDM"],
    artists: ["tom misch","yussef dayes","oscar jerome","alfa mist","mansur brown","kamaal williams","ezra collective","nubya garcia","shabaka","sons of kemet","robert glasper","kamasi washington","thundercat","flying lotus","hiatus kaiyote","moonchild","jordan rakei","anderson .paak","knxwledge","d'angelo","erykah badu","frank ocean","solange","blood orange","badbadnotgood","vulfpeck","cory wong","snarky puppy","domi & jd beck","louis cole","knower","wonk","millennium parade","soil&\"pimp\"sessions","上原ひろみ","hiromi","黒田卓也","馬場智章","石若駿","answer to remember","ermhoi","melraw","kan sano","michael kaneko","mabanua","shingo suzuki","ovall","origami","nujabes","uyamahiroto","bill evans","miles davis","john coltrane","herbie hancock","chet baker","ahmad jamal","grant green","wes montgomery","ryo fukui","福居良","casio","casiopea","t-square","高中正義","菊地成孔","デートコースペンタゴンロイヤルガーデン"],
    kw: ["jazz","neo-soul","neo soul","fusion","bossa","acid jazz","nu jazz","ジャズ","フュージョン","ソウル"]
  },
  "ALT-HIPHOP / BEATS": {
    vec: [0.62, 0.46, 0.24, 0.62, 0.88],
    adj: ["JAZZ / NEO-SOUL", "ELECTRONICA / IDM", "R&B / GROOVE", "INDIE ROCK / POST-PUNK", "CITY POP / SHIBUYA-KEI"],
    artists: ["nujabes","j dilla","madlib","mf doom","madvillain","kendrick lamar","tyler, the creator","earl sweatshirt","mac miller","little simz","loyle carner","noname","saba","smino","jpegmafia","danny brown","run the jewels","a tribe called quest","de la soul","outkast","wu-tang","nas","mos def","common","the roots","kanye west","kid cudi","travis scott","punpee","bim","summit","vaVa","in-d","creativedrugstore","stuts","kid fresino","jjj","feb","5lack","issugi","仙人掌","kzm","tohji","daichi yamamoto","km","sweet william","唾奇","olive oil","evisebeats","shing02","tha blue herb","zorn","creepy nuts","dos monos","荘子it","chelmico","水曜日のカンパネラ"],
    kw: ["hip-hop","hip hop","rap","lo-fi","lofi","boom bap","beat tape","beats","ヒップホップ","ラップ"]
  },
  "ELECTRONICA / IDM": {
    vec: [0.50, 0.48, 0.14, 0.84, 0.64],
    adj: ["ART POP / CHAMBER", "AMBIENT / MODERN CLASSICAL", "SYNTH-POP / NEW WAVE", "SHOEGAZE / DREAM POP", "ALT-HIPHOP / BEATS"],
    artists: ["aphex twin","boards of canada","autechre","squarepusher","four tet","floating points","caribou","jamie xx","fred again","bicep","overmono","burial","bonobo","tycho","jon hopkins","rival consoles","max cooper","moderat","apparat","daft punk","justice","chemical brothers","underworld","massive attack","portishead","tricky","bjork","arca","sophie","oneohtrix point never","tim hecker","fennesz","alva noto","ryoji ikeda","池田亮司","rei harakami","レイ・ハラカミ","aoki takamasa","ametsub","aus","world's end girlfriend","serph","tofubeats","pasocom music club","パソコン音楽クラブ","in show-hajime","yakushimaru","ken ishii","石野卓球","電気グルーヴ","ymo","yellow magic orchestra","テストパターン","susumu yokota","横田進","hiroshi yoshimura","吉村弘","midori takada","高田みどり","環境音楽"],
    kw: ["electronic","electronica","idm","techno","house","breakbeat","drum and bass","uk garage","dubstep","trip-hop","エレクトロニカ","テクノ","ハウス"]
  },
  "AMBIENT / MODERN CLASSICAL": {
    vec: [0.22, 0.42, 0.78, 0.76, 0.24],
    adj: ["ELECTRONICA / IDM", "SOUNDTRACK / SCORE", "FOLK / SINGER-SONGWRITER", "SHOEGAZE / DREAM POP", "JAZZ / NEO-SOUL"],
    artists: ["brian eno","harold budd","stars of the lid","william basinski","gavin bryars","max richter","nils frahm","olafur arnalds","johann johannsson","ryuichi sakamoto","坂本龍一","久石譲","joe hisaishi","haruka nakamura","nujabes","chihei hatakeyama","meitei","冥丁","hakobune","midori takada","hiroshi yoshimura","satoshi ashikawa","芦川聡","yutaka hirose","erik satie","claude debussy","maurice ravel","philip glass","steve reich","terry riley","arvo part","chilly gonzales","yann tiersen","ludovico einaudi"],
    kw: ["ambient","minimal","modern classical","neoclassical","contemporary classical","drone","アンビエント","現代音楽","ピアノソロ","環境音楽"]
  },
  "ART POP / CHAMBER": {
    vec: [0.58, 0.62, 0.48, 0.82, 0.56],
    adj: ["J-INDIE / ALT-ROCK", "ELECTRONICA / IDM", "SHOEGAZE / DREAM POP", "VOCALOID", "SYNTH-POP / NEW WAVE"],
    artists: ["椎名林檎","東京事変","tokyo jihen","水曜日のカンパネラ","wednesday campanella","宇多田ヒカル","utada hikaru","平沢進","p-model","戸川純","ヤプーズ","björk","bjork","kate bush","fiona apple","st. vincent","caroline polachek","fka twigs","weyes blood","julia holter","perfume genius","sufjan stevens","owen pallett","dirty projectors","grizzly bear","animal collective","mitski","ichiko aoba","君島大空","長谷川白紙","daoko","iri","reol","ちゃんみな","ずっと真夜中でいいのに"],
    kw: ["art pop","chamber pop","baroque pop","avant-pop","experimental pop","アートポップ","プログレ"]
  },
  "FOLK / SINGER-SONGWRITER": {
    vec: [0.34, 0.54, 0.86, 0.52, 0.42],
    adj: ["AMBIENT / MODERN CLASSICAL", "J-INDIE / ALT-ROCK", "SHOEGAZE / DREAM POP", "CITY POP / SHIBUYA-KEI", "ART POP / CHAMBER"],
    artists: ["青葉市子","カネコアヤノ","折坂悠太","ハンバートハンバート","七尾旅人","ハナレグミ","アン・サリー","中島みゆき","荒井由実","松任谷由実","井上陽水","はっぴいえんど","高田渡","遠藤賢司","友部正人","柴田聡子","優河","羊文学","nick drake","elliott smith","sufjan stevens","bon iver","fleet foxes","iron & wine","phoebe bridgers","adrianne lenker","big thief","jesse welles","laura marling","vashti bunyan","joni mitchell","bob dylan","leonard cohen","simon & garfunkel","cat stevens","jose gonzalez","kings of convenience"],
    kw: ["folk","singer-songwriter","singer/songwriter","acoustic","フォーク","弾き語り","アコースティック","ssw"]
  },
  "SOUNDTRACK / SCORE": {
    vec: [0.46, 0.48, 0.64, 0.78, 0.38],
    adj: ["AMBIENT / MODERN CLASSICAL", "ELECTRONICA / IDM", "ART POP / CHAMBER", "ANIME / GAME", "JAZZ / NEO-SOUL"],
    artists: ["鷺巣詩郎","shiro sagisu","菅野よう子","yoko kanno","久石譲","澤野弘之","hiroyuki sawano","牛尾憲輔","kensuke ushio","agraph","川井憲次","梶浦由記","光田康典","植松伸夫","下村陽子","岡部啓一","近藤浩治","目黒将司","増田順一","神前暁","林ゆうき","横山克","Evan Call","hans zimmer","ennio morricone","john williams","jonny greenwood","trent reznor","atticus ross","mica levi","daniel lopatin","ludwig goransson","alexandre desplat","thomas newman","ryuichi sakamoto"],
    kw: ["soundtrack","original score","ost","劇伴","サウンドトラック","サントラ","film score","motion picture","game music"]
  },
  "SYNTH-POP / NEW WAVE": {
    vec: [0.68, 0.72, 0.16, 0.56, 0.76],
    adj: ["CITY POP / SHIBUYA-KEI", "ELECTRONICA / IDM", "INDIE ROCK / POST-PUNK", "VOCALOID", "ART POP / CHAMBER"],
    artists: ["perfume","中田ヤスタカ","capsule","きゃりーぱみゅぱみゅ","サカナクション","yellow magic orchestra","ymo","new order","depeche mode","pet shop boys","tears for fears","the human league","kraftwerk","chvrches","magdalena bay","m83","the 1975","metronomy","parcel","parcels","l'impératrice","robyn","charli xcx","carly rae jepsen","grimes","porter robinson","madeon"],
    kw: ["synth-pop","synthpop","new wave","electropop","disco","nu-disco","シンセポップ","ニューウェーブ"]
  },
  "R&B / GROOVE": {
    vec: [0.54, 0.62, 0.42, 0.60, 0.88],
    adj: ["JAZZ / NEO-SOUL", "CITY POP / SHIBUYA-KEI", "ALT-HIPHOP / BEATS", "SYNTH-POP / NEW WAVE", "J-INDIE / ALT-ROCK"],
    artists: ["sza","frank ocean","daniel caesar","h.e.r.","steve lacy","kali uchis","jorja smith","cleo sol","sault","sampha","james blake","kelela","sir","brent faiyaz","kehlani","the weeknd","kaytranada","sade","marvin gaye","stevie wonder","prince","iri","sirup","lucky tapes","nulle","nulbarich","suchmos","vaundy","向井太一","kroi","藤井風","宇多田ヒカル","m-flo","eill","chilli beans"],
    kw: ["r&b","soul","funk","groove","disco","motown","アールアンドビー","ファンク"]
  },
  "GARAGE / PUNK / HEAVY": {
    vec: [0.90, 0.44, 0.22, 0.54, 0.64],
    adj: ["INDIE ROCK / POST-PUNK", "J-INDIE / ALT-ROCK", "MATH ROCK / POST-ROCK", "SHOEGAZE / DREAM POP"],
    artists: ["hi-standard","brahman","ellegarden","10-feet","thee michelle gun elephant","blankey jet city","the blue hearts","the high-lows","クロマニヨンズ","マキシマム ザ ホルモン","sim","coldrain","crossfaith","one ok rock","man with a mission","king gizzard","thee oh sees","ty segall","turnstile","knocked loose","deftones","tool","system of a down","rage against the machine","nirvana","foo fighters","queens of the stone age","green day","blink-182","ramones","the clash","fugazi"],
    kw: ["punk","hardcore","metal","garage","grunge","emo","screamo","パンク","ハードコア","メタル","グランジ"]
  },
  "ANIME / GAME": {
    vec: [0.76, 0.78, 0.24, 0.60, 0.68],
    adj: ["VOCALOID", "SOUNDTRACK / SCORE", "J-INDIE / ALT-ROCK", "SYNTH-POP / NEW WAVE", "J-POP"],
    artists: ["lisa","aimer","reona","claris","kalafina","egoist","supercell","myth & roid","fhana","unison square garden","bump of chicken","asian kung-fu generation","kana-boon","man with a mission","creepy nuts","キタニタツヤ","tatsuya kitani","緑黄色社会","official髭男dism","mrs. green apple","ano","結束バンド","kessoku band","トゲナシトゲアリ","ave mujica","mygo"],
    kw: ["anime","アニメ","opening","ending","theme song","tv size","character song","キャラソン"]
  },
  "J-POP": {
    vec: [0.64, 0.74, 0.34, 0.50, 0.68],
    adj: ["J-INDIE / ALT-ROCK", "CITY POP / SHIBUYA-KEI", "ANIME / GAME", "VOCALOID", "R&B / GROOVE"],
    artists: ["星野源","米津玄師","あいみょん","優里","back number","radwimps","mr.children","サザンオールスターズ","東京事変","藤井風","vaundy","official髭男dism","king gnu","imase","jo1","niziU"],
    kw: ["j-pop","kayokyoku","歌謡曲","jpop"]
  }
};

// Curated high-quality indie seeds for CHAOS / INDIE DIG (JP + Global)
const QUALITY_INDIE_SEEDS = [
  "toe", "羊文学", "きのこ帝国", "踊ってばかりの国", "Betcover!!", "カネコアヤノ",
  "青葉市子", "君島大空", "折坂悠太", "坂本慎太郎", "フィッシュマンズ", "Lamp",
  "cero", "ミツメ", "Yogee New Waves", "Tempalay", "For Tracy Hyde", "kurayamisaka",
  "mouse on the keys", "LITE", "tricot", "大象體操 Elephant Gym", "Parannoul",
  "Tom Misch", "Yussef Dayes", "Alfa Mist", "Hiatus Kaiyote", "Khruangbin", "Crumb",
  "Men I Trust", "Alvvays", "Beach House", "Slowdive", "DIIV", "Fontaines D.C.",
  "Black Country, New Road", "Big Thief", "Faye Webster", "Japanese Breakfast",
  "Four Tet", "Floating Points", "Bonobo", "Nils Frahm", "haruka nakamura",
  "Rei Harakami", "パソコン音楽クラブ", "STUTS", "KID FRESINO", "WONK",
  "Sweet William", "Nujabes", "長谷川白紙", "中村佳穂", "柴田聡子", "Cornelius",
  "Blood Orange", "BADBADNOTGOOD", "Sault", "Cleo Sol", "Sampha", "Nubya Garcia",
  "Tame Impala", "Unknown Mortal Orchestra", "King Krule", "Radiohead", "The Smile"
];

// Low-quality / spam / karaoke / cover-mill detector
const LOW_QUALITY_RE = /(\bkaraoke\b|\boff[\s\-]?vocal\b|\(\s*instrumental\s*\)|\[\s*instrumental\s*\]|instrumental\s*ver|インストゥルメンタル|カラオケ|ｵﾌﾎﾞｰｶﾙ|伴奏|ガイドメロディ|music\s*box|オルゴール|lullaby|睡眠用|作業用bgm|自律神経|α波|alpha\s*wave|relaxing\s*piano|piano\s*cover|guitar\s*cover|8[\-\s]?bit\s*cover|chiptune\s*cover|tribute\s*to\b|in\s*the\s*style\s*of\b|originally\s*performed\s*by|歌ってみた|弾いてみた|叩いてみた|吹奏楽アレンジ|ringtone|着メロ|baby\s*sleep|meditation\s*music|spa\s*music|white\s*noise|sound\s*effect|効果音)/i;
const SPAM_ALBUM_RE = /(100\s*greatest|50\s*best|ultimate\s*hits\s*collection|workout\s*mega\s*mix|karaoke\s*hits|tribute\s*band|music\s*box\s*collection|オルゴールコレクション|ベスト・ヒッツ\d{2})/i;
const QUALITY_LABEL_RE = /(warp|4ad|sub pop|ninja tune|stones throw|domino|brainfeeder|matador|rough trade|sacred bones|topshelf|kscope|jagjaguwar|secretly canadian|captured tracks|kakubarhythm|カクバリズム|残響|p-vine|felicity|awdr|origami|summit|jazzy sport|hyderabad|brainfeeder|hyperdub|planet mu|kranky|erased tapes|gondwana|brownswood|international anthem|flau|noble|rallye|second royal|sazanami|feline|niw!|machupicchu|merge|saddle creek|bella union|mexican summer|carpark|run for cover|polyvinyl|big dada|tru thoughts|partisan|leaving records|light in the attic)/i;

// Mega-hit commercial / major pop artists so INDIE Q stays strict & honest
const MAINSTREAM_MAJOR_RE = /^(yoasobi|ado|official髭男dism|official hige dandism|mrs\.?\s*green apple|米津玄師|kenshi yonezu|あいみょん|aimyon|優里|yuuri|back number|radwimps|mr\.?\s*children|サザンオールスターズ|vaundy|藤井風|fujii kaze|king gnu|星野源|gen hoshino|imase|lisa|aimer|tuki\.?|niziu|jo1|creepy nuts|yama|eve|まふまふ|そらる|deco\*27|ayase|緑黄色社会|ano|結束バンド|taylor swift|ed sheeran|billie eilish|the weeknd|bruno mars|justin bieber|ariana grande|dua lipa|coldplay|maroon 5|imagine dragons|bts|blackpink|newjeans|aespa|twice|stray kids|seventeen|drake|olivia rodrigo|sabrina carpenter|lady gaga|katy perry|rihanna|beyonc[eé]|post malone)$/i;

const DERIVATIVE_PENALTY_RE = /(sped\s*up|slowed\s*[\+&]?\s*reverb|nightcore|tiktok|tv\s*size|short\s*ver|game\s*size|greatest\s*hits|best\s*of|complete\s*best|megamix|100\s*hits|ringtone)/i;

const GENRE_INDIE_BIAS = {
  "MATH ROCK / POST-ROCK": 16,
  "SHOEGAZE / DREAM POP": 16,
  "AMBIENT / MODERN CLASSICAL": 15,
  "ELECTRONICA / IDM": 14,
  "JAZZ / NEO-SOUL": 13,
  "ART POP / CHAMBER": 13,
  "FOLK / SINGER-SONGWRITER": 12,
  "J-INDIE / ALT-ROCK": 10,
  "INDIE ROCK / POST-PUNK": 10,
  "ALT-HIPHOP / BEATS": 10,
  "CITY POP / SHIBUYA-KEI": 8,
  "SYNTH-POP / NEW WAVE": 7,
  "GARAGE / PUNK / HEAVY": 8,
  "R&B / GROOVE": 5,
  "SOUNDTRACK / SCORE": 4,
  "VOCALOID": 3,
  "NET-POP / J-ROCK": -5,
  "ANIME / GAME": -12,
  "J-POP": -15
};

const GENRE_BASE_BPM = {
  "AMBIENT / MODERN CLASSICAL": 74,
  "FOLK / SINGER-SONGWRITER": 88,
  "ALT-HIPHOP / BEATS": 90,
  "JAZZ / NEO-SOUL": 94,
  "R&B / GROOVE": 96,
  "SOUNDTRACK / SCORE": 98,
  "CITY POP / SHIBUYA-KEI": 112,
  "SHOEGAZE / DREAM POP": 114,
  "ART POP / CHAMBER": 116,
  "ELECTRONICA / IDM": 122,
  "SYNTH-POP / NEW WAVE": 122,
  "J-POP": 124,
  "J-INDIE / ALT-ROCK": 126,
  "INDIE ROCK / POST-PUNK": 128,
  "MATH ROCK / POST-ROCK": 132,
  "NET-POP / J-ROCK": 136,
  "ANIME / GAME": 146,
  "VOCALOID": 152,
  "GARAGE / PUNK / HEAVY": 162
};

function normStr(s) {
  return String(s || "").toLowerCase().normalize("NFKC").trim();
}

// v2.3.0: Token-based exact artist matching (zero substring false positives for short names like eve/じん/ryo/flower/ハチ)
function tokenizeArtistNames(raw) {
  const full = normStr(raw);
  const tokens = new Set();
  if (!full) return tokens;
  tokens.add(full);
  // Strip trailing parenthetical annotations like "(feat. ...)" or "(CV: ...)" for primary name
  const stripped = full.replace(/\s*[\(\[【].*?[\)\]】]\s*/g, " ").replace(/\s+/g, " ").trim();
  if (stripped) tokens.add(stripped);
  const mainOnly = stripped.split(/\s+(?:feat\.?|ft\.?|featuring|with|vs\.?)\s+/i)[0]?.trim();
  if (mainOnly) tokens.add(mainOnly);
  // Split on collaboration delimiters while preserving hyphens/dots inside band names (n-buna, r-906, m-flo, 10-feet)
  const parts = full
    .replace(/(?:^|[\s(\[【])(?:feat\.?|ft\.?|featuring|with|vs\.?)(?=[\s)\]】]|$)/gi, ",")
    .split(/[\,&\/×、\+\(\)\[\]【】;]+/);
  for (const p of parts) {
    const clean = p.replace(/^\s+|\s+$/g, "").replace(/\s+/g, " ");
    if (clean) tokens.add(clean);
  }
  return tokens;
}

function artistMatchesDictEntry(artistStr, dictEntry) {
  const d = normStr(dictEntry);
  if (!d) return false;
  const tokens = tokenizeArtistNames(artistStr);
  return tokens.has(d);
}

// v2.3.0: Strict synthetic voicebank & vocal synth credit detector
const SYNTH_VOICE_JP_RE = /(初音ミク|重音テト|鏡音リン|鏡音レン|巡音ルカ|可不|星界|裏命|狐子|羽累|歌愛ユキ|足立レイ|ずんだもん|東北きりたん|結月ゆかり|紲星あかり|琴葉茜|琴葉葵|鳴花ヒメ|鳴花ミコト|音街ウナ|神威がくぽ|洛天依|心華|知声|花隈千冬|夏色花梨|小春六花|ボカロ|ボカコレ)/i;
const SYNTH_VOICE_LATIN_RE = /\b(hatsune\s*miku|kasane\s*teto|kagamine\s*rin|kagamine\s*len|megurine\s*luka|vocaloid|synthesizer\s*v|synthv|utau|cevio|voisona|neutrino|v\s*flower|v4\s*flower|megpoid|miku\s*expo|mikunopolis)\b/i;
const SYNTH_VOICE_EXACT_TOKENS = new Set([
  "初音ミク", "hatsune miku", "重音テト", "kasane teto", "鏡音リン", "鏡音レン",
  "巡音ルカ", "gumi", "ia", "meiko", "kaito", "可不", "kafu", "星界", "裏命",
  "flower", "v flower", "v4 flower", "歌愛ユキ", "足立レイ", "ずんだもん",
  "結月ゆかり", "音街ウナ", "vocaloid", "synthesizer v", "utau", "cevio"
]);

function hasSynthVoiceCredit(t) {
  if (!t) return false;
  if (t.vocadbId || t.isVocaloidOriginal === true) return true;
  const ownText = `${t.artist || ""} ${t.title || ""} ${t.album || ""}`;
  if (SYNTH_VOICE_JP_RE.test(ownText) || SYNTH_VOICE_LATIN_RE.test(ownText)) return true;
  const artistTokens = tokenizeArtistNames(t.artist || "");
  for (const tok of artistTokens) {
    if (SYNTH_VOICE_EXACT_TOKENS.has(tok)) return true;
  }
  const titleTokens = tokenizeArtistNames(t.title || "");
  for (const tok of titleTokens) {
    if (SYNTH_VOICE_EXACT_TOKENS.has(tok)) return true;
  }
  return false;
}

function isVocaloidQuery(q) {
  const s = normStr(q);
  if (!s) return false;
  if (SYNTH_VOICE_JP_RE.test(s) || SYNTH_VOICE_LATIN_RE.test(s)) return true;
  if (SYNTH_VOICE_EXACT_TOKENS.has(s)) return true;
  if (/^(ボカロ|ボカコレ|vocaloid|synthesizer\s*v|utau|cevio)$/i.test(s)) return true;
  const vocaArtists = SUBGENRE_PROFILES["VOCALOID"]?.artists || [];
  if (vocaArtists.some(a => artistMatchesDictEntry(s, a))) return true;
  return false;
}

const GAME_OST_NOISE_RE = /(apex\s*legends|fortnite|valorant|overwatch|call\s*of\s*duty|league\s*of\s*legends|genshin\s*impact|minecraft|roblox|original\s*game\s*soundtrack|video\s*game\s*soundtrack|\bost\b|original\s*soundtrack|オリジナル・?サウンドトラック|ゲームミュージック)/i;
const COMPILATION_NOISE_RE = /(^various\s*artists$|^va$|^v\.a\.$|now\s*that'?s\s*what\s*i\s*call|greatest\s*hits\s*compilation|mega\s*hits|ベスト・?セレクション|オムニバス)/i;

// v2.3.0: Unified Relevance Gate before tracks enter the shelf
function scoreTrackRelevance(t, ctx = {}) {
  if (!t || !t.title || !t.artist) return { pass: false, score: 0, reason: "missing_meta" };
  const mode = ctx.mode || "";
  const seedQ = normStr(ctx.seedQuery || "");
  const expectedArtist = normStr(ctx.expectedArtist || "");
  const isVocaRoute = !!ctx.isVocaloidRoute;

  if (isLowQualityTrack(t)) return { pass: false, score: 0, reason: "low_quality" };

  const hay = `${t.title} ${t.artist} ${t.album || ""} ${t.rawGenre || ""}`;
  // Block game/film OST & compilation noise unless explicitly in OST mode or seed mentions OST/game
  const seedWantsOst = mode === "ost" || /(ost|soundtrack|サントラ|劇伴|game|ゲーム|アニメ)/i.test(seedQ);
  if (!seedWantsOst && GAME_OST_NOISE_RE.test(hay)) {
    return { pass: false, score: 5, reason: "ost_noise" };
  }
  if (COMPILATION_NOISE_RE.test(normStr(t.artist)) || COMPILATION_NOISE_RE.test(normStr(t.album))) {
    return { pass: false, score: 10, reason: "compilation_noise" };
  }

  let score = 70;
  // When querying a specific artist, enforce token-level artist alignment
  if (expectedArtist) {
    const expTokens = tokenizeArtistNames(expectedArtist);
    const trTokens = tokenizeArtistNames(t.artist);
    let matched = false;
    for (const et of expTokens) {
      if (trTokens.has(et)) { matched = true; break; }
    }
    if (!matched) {
      // Allow clean ASCII/JP alias only if normalized full string shares a long (>=4 char) contiguous word
      const trFull = normStr(t.artist);
      if (expectedArtist.length >= 4 && (trFull.includes(expectedArtist) || expectedArtist.includes(trFull))) {
        score -= 10;
      } else {
        return { pass: false, score: 15, reason: "artist_mismatch" };
      }
    } else {
      score += 20;
    }
  }

  // On Vocaloid-led route, require verified synthetic voice credit or VocaDB origin
  if (isVocaRoute && !hasSynthVoiceCredit(t)) {
    return { pass: false, score: 15, reason: "non_vocaloid_on_voca_route" };
  }

  return { pass: score >= 45, score: Math.min(100, score), reason: "ok" };
}

function isLowQualityTrack(t) {
  if (!t || !t.title || !t.artist) return true;
  const hay = `${t.title} ${t.artist} ${t.album || ""}`;
  if (LOW_QUALITY_RE.test(hay)) return true;
  if (SPAM_ALBUM_RE.test(t.album || "")) return true;
  // Filter super short skits (< 25s) if duration is known
  if (t.durationSec && t.durationSec > 0 && t.durationSec < 25) return true;
  // Generic cover mills like "Piano Tribute Players", "Vitamin String Quartet" etc.
  if (/(tribute players|karaoke|music box|lullaby babies|relaxing piano crew|study music|sleep music)/i.test(t.artist)) return true;
  return false;
}

function classifyTrack(t) {
  const artistL = normStr(t.artist);
  const titleL = normStr(t.title);
  const albumL = normStr(t.album);
  const rawGenreL = normStr(t.rawGenre || t.genre || "");
  const routeL = normStr(t.route || "");
  const tagsL = (t.tags || []).map(normStr).join(" ");
  const full = `${artistL} ${titleL} ${albumL} ${rawGenreL} ${tagsL}`;
  const synthCredited = hasSynthVoiceCredit(t);

  const scores = {};
  for (const [sub, cfg] of Object.entries(SUBGENRE_PROFILES)) {
    // v2.3.0: Strict VOCALOID gate — never classify as VOCALOID without synth-voice credit or VocaDB origin
    if (sub === "VOCALOID" && !synthCredited) continue;

    let sc = 0;
    // Exact token artist dictionary match ONLY (no substring includes leaks!)
    for (const a of cfg.artists) {
      if (artistMatchesDictEntry(t.artist, a)) {
        sc += (artistL === normStr(a)) ? 14 : 11;
        break;
      }
    }
    // Keyword match strictly on the track's own metadata (never pollute with discovery route!)
    for (const kw of cfg.kw) {
      if (sub === "VOCALOID" && !synthCredited) continue;
      if (rawGenreL.includes(kw)) sc += 4;
      if (titleL.includes(kw) || albumL.includes(kw)) sc += 3.5;
      if (artistMatchesDictEntry(t.artist, kw)) sc += 5;
      if (tagsL.includes(kw) && kw !== "vocaloid") sc += 2.5;
    }
    if (sub === "VOCALOID" && synthCredited) {
      sc += (t.vocadbId || t.isVocaloidOriginal) ? 16 : 12;
    }
    if (sc > 0) scores[sub] = sc;
  }

  // Fallback mapping from iTunes primaryGenreName when no strong dictionary match
  if (Object.keys(scores).length === 0 || Math.max(...Object.values(scores)) < 4) {
    if (synthCredited) {
      scores["VOCALOID"] = (scores["VOCALOID"] || 0) + 12;
    }
    else if (/hip[\-\s]?hop|rap|ヒップホップ|ラップ/.test(rawGenreL)) scores["ALT-HIPHOP / BEATS"] = (scores["ALT-HIPHOP / BEATS"] || 0) + 5;
    else if (/jazz|ジャズ|soul|ソウル/.test(rawGenreL)) scores["JAZZ / NEO-SOUL"] = (scores["JAZZ / NEO-SOUL"] || 0) + 5;
    else if (/r&b|funk|ファンク/.test(rawGenreL)) scores["R&B / GROOVE"] = (scores["R&B / GROOVE"] || 0) + 5;
    else if (/electronic|エレクトロニック|dance|ダンス|techno|house/.test(rawGenreL)) scores["ELECTRONICA / IDM"] = (scores["ELECTRONICA / IDM"] || 0) + 5;
    else if (/classical|クラシック|ambient|new age/.test(rawGenreL)) scores["AMBIENT / MODERN CLASSICAL"] = (scores["AMBIENT / MODERN CLASSICAL"] || 0) + 5;
    else if (/soundtrack|サウンドトラック/.test(rawGenreL)) scores["SOUNDTRACK / SCORE"] = (scores["SOUNDTRACK / SCORE"] || 0) + 5;
    else if (/singer|folk|フォーク|acoustic/.test(rawGenreL)) scores["FOLK / SINGER-SONGWRITER"] = (scores["FOLK / SINGER-SONGWRITER"] || 0) + 5;
    else if (/metal|punk|hard rock|パンク|メタル/.test(rawGenreL)) scores["GARAGE / PUNK / HEAVY"] = (scores["GARAGE / PUNK / HEAVY"] || 0) + 5;
    else if (/anime|アニメ/.test(rawGenreL)) {
      scores["ANIME / GAME"] = (scores["ANIME / GAME"] || 0) + 5;
    }
    else if (/alternative|オルタナティブ|indie/.test(rawGenreL)) {
      const isJP = /[\u3040-\u30ff\u4e00-\u9faf]/.test(t.artist + t.title);
      const k = isJP ? "J-INDIE / ALT-ROCK" : "INDIE ROCK / POST-PUNK";
      scores[k] = (scores[k] || 0) + 5;
    }
    else if (/rock|ロック/.test(rawGenreL)) {
      const isJP = /[\u3040-\u30ff\u4e00-\u9faf]/.test(t.artist + t.title);
      const k = isJP ? "J-INDIE / ALT-ROCK" : "INDIE ROCK / POST-PUNK";
      scores[k] = (scores[k] || 0) + 4.5;
    }
    else if (/j-pop|歌謡曲/.test(rawGenreL)) {
      if (t.year && Number(t.year) >= 1975 && Number(t.year) <= 1989) {
        scores["CITY POP / SHIBUYA-KEI"] = (scores["CITY POP / SHIBUYA-KEI"] || 0) + 5;
      } else {
        scores["J-POP"] = (scores["J-POP"] || 0) + 4.5;
      }
    }
    else {
      scores["INDIE ROCK / POST-PUNK"] = (scores["INDIE ROCK / POST-PUNK"] || 0) + 2;
    }
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const primary = ranked[0][0];
  const secondary = ranked[1] && ranked[1][1] >= ranked[0][1] * 0.55 ? ranked[1][0] : null;

  // Build 5D sonic profile [energy, brightness, acousticness, complexity, groove]
  const baseVec = [...SUBGENRE_PROFILES[primary].vec];
  if (secondary && SUBGENRE_PROFILES[secondary]) {
    const sv = SUBGENRE_PROFILES[secondary].vec;
    for (let i = 0; i < 5; i++) baseVec[i] = Number((baseVec[i] * 0.72 + sv[i] * 0.28).toFixed(2));
  }
  // Fine adjustments from title/album/duration/year cues
  if (/(acoustic|unplugged|piano|solo|弾き語り|静か|lull|night|夜|眠)/i.test(titleL)) {
    baseVec[0] = Math.max(0.12, baseVec[0] - 0.22);
    baseVec[2] = Math.min(0.95, baseVec[2] + 0.22);
  }
  if (/(remix|club|dance|dub|edit|mix)/i.test(titleL)) {
    baseVec[0] = Math.min(0.95, baseVec[0] + 0.12);
    baseVec[4] = Math.min(0.96, baseVec[4] + 0.16);
    baseVec[2] = Math.max(0.08, baseVec[2] - 0.15);
  }
  if (/(live|session|at\s|スタジオライブ)/i.test(titleL + " " + albumL)) {
    baseVec[2] = Math.min(0.95, baseVec[2] + 0.14);
    baseVec[3] = Math.min(0.96, baseVec[3] + 0.08);
  }
  if (t.durationSec && t.durationSec > 360) {
    baseVec[3] = Math.min(0.98, baseVec[3] + 0.12);
  }

  // Estimate per-track BPM (genre baseline + title/mood/duration cues + deterministic artist jitter)
  let estBpm = GENRE_BASE_BPM[primary] ?? 118;
  if (secondary && GENRE_BASE_BPM[secondary]) estBpm = estBpm * 0.75 + GENRE_BASE_BPM[secondary] * 0.25;
  if (/(ballad|slow|lull|night|rain|sleep|ambient|waltz|piano|acoustic|弾き語り|静か|夜|眠|バラード)/i.test(titleL)) estBpm -= 16;
  if (/(fast|speed|run|drive|rush|punk|dnb|drum\s*and\s*bass|club|dance|hyper|疾走|高速|ビート)/i.test(titleL)) estBpm += 16;
  if (t.durationSec && t.durationSec > 340) estBpm -= 7;
  let artHash = 0;
  for (let i = 0; i < artistL.length; i++) artHash = (artHash * 31 + artistL.charCodeAt(i)) | 0;
  estBpm += ((Math.abs(artHash) % 13) - 6);
  estBpm = Math.max(62, Math.min(188, Math.round(estBpm)));

  // Stricter & realistic INDIE Q score (0..98)
  const cleanArtistForMain = artistL.replace(/\s*(feat\.|ft\.|&|,).*$/i, "").trim();
  const isMainstream = MAINSTREAM_MAJOR_RE.test(cleanArtistForMain);
  let quality = 34;
  if (isLowQualityTrack(t)) {
    quality = 8;
  } else {
    quality += (GENRE_INDIE_BIAS[primary] ?? 0);
    if (secondary) quality += Math.round((GENRE_INDIE_BIAS[secondary] ?? 0) * 0.3);

    if (!isMainstream) {
      if (ranked[0][1] >= 12) quality += 14;
      else if (ranked[0][1] >= 8) quality += 9;
      else if (ranked[0][1] >= 5) quality += 4;
    } else {
      quality -= 16;
    }

    // Craft & indie-scene signals
    if (QUALITY_LABEL_RE.test(full)) quality += 15;
    if (albumL && !/(compilation|various|greatest hits|best of|complete)/i.test(albumL)) quality += 5;
    if (/\b(ep|lp)\b/i.test(albumL)) quality += 5;
    if (t.isInstrumental || baseVec[3] >= 0.78) quality += 7;
    if (t.source === "niconico" || t.source === "soundcloud" || /(bandcamp|soundcloud|vocadb|良質インディー)/i.test(routeL)) quality += 8;
    if (t.durationSec && t.durationSec >= 150 && t.durationSec <= 540) quality += 3;
    if (t.tags && t.tags.length >= 3) quality += 3;

    // Derivative / commercial filler penalties
    if (DERIVATIVE_PENALTY_RE.test(`${titleL} ${albumL}`)) quality -= 22;
    if (t.durationSec && t.durationSec > 0 && t.durationSec < 95) quality -= 10;

    if (isMainstream) quality = Math.min(quality, 52);
  }
  quality = Math.max(5, Math.min(98, Math.round(quality)));

  // Derived concise tags
  const staleGenreTags = new Set(["VOCALOID","NET-POP","J-POP","ANIME","J-INDIE","INDIE ROCK","MATH ROCK","SHOEGAZE","CITY POP","JAZZ","ALT-HIPHOP","ELECTRONICA","AMBIENT","ART POP","FOLK","SOUNDTRACK","SYNTH-POP","R&B","GARAGE"]);
  const tagSet = new Set((t.tags || []).filter(tg => !staleGenreTags.has(String(tg).toUpperCase())));
  tagSet.add(primary.split(" / ")[0]);
  if (secondary) tagSet.add(secondary.split(" / ")[0]);
  if (t.year && /^\d{4}$/.test(String(t.year))) tagSet.add(`${Math.floor(Number(t.year)/10)*10}s`);
  if (baseVec[0] >= 0.72) tagSet.add("HIGH-ENERGY");
  else if (baseVec[0] <= 0.38) tagSet.add("MELLOW");
  if (baseVec[2] >= 0.65) tagSet.add("ORGANIC");
  if (baseVec[3] >= 0.78) tagSet.add("INTRICATE");
  if (baseVec[4] >= 0.76) tagSet.add("GROOVY");

  return {
    subgenre: primary,
    subgenre2: secondary,
    sonicVec: baseVec.map(v => Number(Math.max(0.05, Math.min(0.98, v)).toFixed(2))),
    estBpm,
    qualityScore: quality,
    tags: Array.from(tagSet).slice(0, 8)
  };
}

function enrichTrack(t) {
  const c = classifyTrack(t);
  return {
    ...t,
    rawGenre: t.rawGenre || t.genre || "Unknown",
    genre: c.subgenre,
    subgenre: c.subgenre,
    subgenre2: c.subgenre2,
    sonicVec: t.measuredSonicVec || c.sonicVec,
    estBpm: c.estBpm,
    qualityScore: c.qualityScore,
    tags: c.tags
  };
}

/* =========================================================================
   2. SAFE AUDIO ENGINE (LOUDNESS NORMALIZER + CORS FALLBACK + PEAK HOOK)
   ========================================================================= */

const GENRE_BASE_LUFS = {
  "VOCALOID": -6.4,
  "NET-POP / J-ROCK": -7.0,
  "GARAGE / PUNK / HEAVY": -6.8,
  "ANIME / GAME": -7.0,
  "J-POP": -7.5,
  "SYNTH-POP / NEW WAVE": -8.2,
  "ALT-HIPHOP / BEATS": -8.5,
  "J-INDIE / ALT-ROCK": -8.8,
  "INDIE ROCK / POST-PUNK": -9.0,
  "R&B / GROOVE": -9.2,
  "ART POP / CHAMBER": -9.5,
  "ELECTRONICA / IDM": -9.5,
  "MATH ROCK / POST-ROCK": -10.2,
  "SHOEGAZE / DREAM POP": -10.5,
  "CITY POP / SHIBUYA-KEI": -11.6,
  "JAZZ / NEO-SOUL": -13.0,
  "SOUNDTRACK / SCORE": -13.8,
  "FOLK / SINGER-SONGWRITER": -14.2,
  "AMBIENT / MODERN CLASSICAL": -16.5
};

function estimateTrackLufs(tr) {
  if (!tr) return -10.5;
  let lufs = GENRE_BASE_LUFS[tr.subgenre] ?? -9.8;
  if (tr.subgenre2 && GENRE_BASE_LUFS[tr.subgenre2] != null) {
    lufs = lufs * 0.75 + GENRE_BASE_LUFS[tr.subgenre2] * 0.25;
  }
  const yr = Number(tr.year);
  if (yr >= 1950 && yr <= 2030) {
    if (yr <= 1985) lufs -= 3.4;
    else if (yr <= 1995) lufs -= 2.1;
    else if (yr <= 2004) lufs -= 0.8;
    else if (yr >= 2016) lufs += 0.9;
    else if (yr >= 2008) lufs += 0.4;
  }
  const tL = normStr(`${tr.title || ""} ${tr.album || ""}`);
  if (/(acoustic|unplugged|piano|solo|弾き語り|静か|lull)/i.test(tL)) lufs -= 2.6;
  if (/(live|session|at\s|スタジオライブ)/i.test(tL)) lufs -= 1.6;
  if (/(remaster)/i.test(tL)) lufs += 1.4;
  if (/(remix|club|dub|edit)/i.test(tL)) lufs += 0.9;
  return Math.round(Math.max(-18.5, Math.min(-5.5, lufs)) * 10) / 10;
}

const SCENE_PRESETS = {
  chill: {
    label: "深夜チル",
    genres: ["JAZZ / NEO-SOUL", "AMBIENT / MODERN CLASSICAL", "CITY POP / SHIBUYA-KEI", "FOLK / SINGER-SONGWRITER", "SHOEGAZE / DREAM POP", "R&B / GROOVE", "SOUNDTRACK / SCORE"],
    maxEnergy: 0.64, chaos: 25, normMode: "night", flowMode: true, minQuality: 45
  },
  explore: {
    label: "未知開拓",
    genres: null, maxEnergy: 1.0, chaos: 82, normMode: "auto", flowMode: true, minQuality: 65
  },
  voca: {
    label: "ボカロ・ネット",
    genres: ["VOCALOID", "NET-POP / J-ROCK", "ANIME / GAME"],
    maxEnergy: 1.0, chaos: 50, normMode: "auto", flowMode: true, minQuality: 45
  },
  guitar: {
    label: "生音インディー",
    genres: ["MATH ROCK / POST-ROCK", "SHOEGAZE / DREAM POP", "J-INDIE / ALT-ROCK", "INDIE ROCK / POST-PUNK", "JAZZ / NEO-SOUL"],
    maxEnergy: 1.0, chaos: 48, normMode: "auto", flowMode: true, minQuality: 50
  }
};

const ZINE_CARDS = [
  {
    kicker: "GEAR & RECORDING // 01",
    title: "Fender Rhodes の『鐘のような倍音』はどう生まれる？",
    body: "鍵盤を押すと内部の金属棒（タイン）をハンマーが叩き、その振動をエレキギターと同じ磁気ピックアップで拾います。弱く弾けば温かく丸い音、強く叩くと歪み混じりの鈴のような倍音が立ち、ネオソウルやシティポップの夜気を作ります。",
    query: "Tom Misch"
  },
  {
    kicker: "DRUM & RHYTHM // 02",
    title: "キックとベースが『語り合う』4つ打ちの秘密",
    body: "踊れるのに聴き疲れしないトラックは、バスドラムとベースラインが同じ瞬間にぶつからず、16分音符単位で隙間を譲り合っています。サカナクションやUKジャズの気持ちよさは、この『鳴っていない隙間』の設計にあります。",
    query: "サカナクション"
  },
  {
    kicker: "STUDIO TECHNIQUE // 03",
    title: "部屋の鳴りを録る『ルームマイク』と生音インディー",
    body: "toeや羊文学のようなバンドサウンドが立体的に聴こえるのは、楽器の目の前に立てるマイクだけでなく、数メートル離れた位置に『部屋の反響音』を拾うルームマイクを混ぜているから。スピーカーの奥に部屋の奥行きが現れます。",
    query: "toe"
  },
  {
    kicker: "GUITAR TEXTURE // 04",
    title: "シューゲイザーの『音の壁』はリバーブの順番が逆",
    body: "通常のギターは『歪み→残響（リバーブ）』の順で繋ぎますが、My Bloody Valentine以降は『残響→歪み』の逆順が多用されます。残響そのものを歪ませることで、輪郭が溶けた雲のような独特の轟音が生まれます。",
    query: "Slowdive"
  },
  {
    kicker: "BEATMAKING // 05",
    title: "J Dilla が壊した『クオンタイズ（機械の格子）』",
    body: "ドラムマシンの拍を正確無比なグリッドに揃えず、スネアを数ミリ秒だけ遅らせたりハイハットをわずかにヨレさせることで、人間が呼吸しているような『酔っ払ったグルーヴ』が生まれ、現代のローファイやネオソウルの基礎になりました。",
    query: "J Dilla"
  },
  {
    kicker: "ARRANGEMENT // 06",
    title: "オープンチューニングが変えるギターの和声",
    body: "アメリカン・フットボールやマスロックでは、標準のチューニングを崩して開放弦だけで美しいコードが鳴るように調律します。これにより普通の押さえ方では届かない透明な響きと、アルペジオの複雑な絡み合いが可能になります。",
    query: "American Football"
  },
  {
    kicker: "ANALOG WARMTH // 07",
    title: "テープサチュレーションが『聴き疲れ』を防ぐ理由",
    body: "デジタル録音は耳に刺さる高域までそのまま記録しますが、磁気テープを通すと微細な倍音が付加されつつ鋭いピークが自然に丸まります。古いシティポップや現代の宅録インディーが長時間聴いても心地よい秘密です。",
    query: "Lamp"
  },
  {
    kicker: "ORCHESTRATION // 08",
    title: "劇伴音楽における『ライトモティーフ』の仕掛け",
    body: "映画やアニメの劇伴では、特定の人物や感情に短い旋律（モティーフ）を割り当て、場面によって楽器編成や調性を変えて再登場させます。同じメロディがピアノ独奏から重厚な弦楽へ変わることで、言葉以上の物語が立ち上がります。",
    query: "鷺巣詩郎"
  }
];

const $ = id => document.getElementById(id);

function escHtml(s) {
  return String(s || "").replace(/[&<>"']/g, function (m) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
  });
}

function makeTrackId(artist, title) {
  return `${normStr(artist)}::${normStr(title)}`;
}

function baseTitleKey(artist, title) {
  const cleanTitle = normStr(title)
    .replace(/\([^)]*\)/g, "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/-\s*(single|remaster|remix|live|acoustic|edit|version|ver\.?|feat\.?|ft\.?).*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return `${normStr(artist)}::${cleanTitle || normStr(title)}`;
}

function formatTime(sec) {
  const n = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(n / 60);
  const s = n % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
