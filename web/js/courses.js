/* Lesson content: [text, romanised pronunciation] for each language, in the same
   order as the English items in UNITS. These were written by hand, not by the
   translation model. */
(function (root) {
  "use strict";

  const UNITS = [
    {
      id: "greet", title: "Greetings", sign: 0,
      items: ["hello", "thank you", "yes", "no", "sorry", "good"],
    },
    {
      id: "food", title: "Food and drink", sign: 1,
      items: ["water", "tea", "milk", "rice", "salt", "fruit"],
    },
    {
      id: "family", title: "Family", sign: 0,
      items: ["mother", "father", "older brother", "older sister", "friend", "child"],
    },
    {
      id: "numbers", title: "Numbers", sign: 2,
      items: ["one", "two", "three", "four", "five", "six"],
    },
    {
      id: "places", title: "Around town", sign: 0,
      items: ["house", "road", "shop", "village", "school", "book"],
    },
    {
      id: "talk", title: "First conversations", sign: 0, sentences: true,
      items: [
        "My name is Asha", "How are you?", "I need water",
        "Where is the station?", "I don't understand", "How much is this?",
      ],
    },
  ];

  // Other English answers to accept when the learner types a meaning
  const ACCEPT = {
    hello: ["hi", "greetings", "namaste"], "thank you": ["thanks"],
    sorry: ["excuse me", "pardon", "forgive me"], good: ["nice", "okay", "well", "fine"],
    rice: ["cooked rice"], mother: ["mom", "mum", "mama"], father: ["dad", "papa"],
    "older brother": ["brother", "elder brother", "big brother"],
    "older sister": ["sister", "elder sister", "big sister"],
    child: ["kid", "baby"], one: ["1"], two: ["2"], three: ["3"], four: ["4"],
    five: ["5"], six: ["6"], house: ["home"], road: ["street"], shop: ["store"],
    "How are you?": ["are you well"], "I need water": ["i want water"],
    "I don't understand": ["i do not understand", "i didnt understand", "i did not understand"],
    "How much is this?": ["how much does this cost", "how much is it", "what is the price of this"],
    "Where is the station?": ["wheres the station"],
    "My name is Asha": ["my names asha", "i am asha"],
  };

  const COURSES = {
    hi: {
      name: "Hindi", native: "हिन्दी",
      greet: [["नमस्ते", "namaste"], ["धन्यवाद", "dhanyavaad"], ["हाँ", "haan"], ["नहीं", "nahin"], ["माफ़ कीजिए", "maaf keejiye"], ["अच्छा", "achchha"]],
      food: [["पानी", "paani"], ["चाय", "chaay"], ["दूध", "doodh"], ["चावल", "chaaval"], ["नमक", "namak"], ["फल", "phal"]],
      family: [["माँ", "maan"], ["पिता", "pita"], ["भैया", "bhaiya"], ["दीदी", "deedi"], ["दोस्त", "dost"], ["बच्चा", "bachcha"]],
      numbers: [["एक", "ek"], ["दो", "do"], ["तीन", "teen"], ["चार", "chaar"], ["पाँच", "paanch"], ["छह", "chhah"]],
      places: [["घर", "ghar"], ["सड़क", "sadak"], ["दुकान", "dukaan"], ["गाँव", "gaanv"], ["स्कूल", "skool"], ["किताब", "kitaab"]],
      talk: [["मेरा नाम आशा है", "mera naam Asha hai"], ["आप कैसे हैं?", "aap kaise hain?"], ["मुझे पानी चाहिए", "mujhe paani chaahiye"], ["स्टेशन कहाँ है?", "steshan kahaan hai?"], ["मुझे समझ नहीं आया", "mujhe samajh nahin aaya"], ["यह कितने का है?", "yah kitne ka hai?"]],
    },
    bn: {
      name: "Bengali", native: "বাংলা",
      greet: [["নমস্কার", "nomoshkar"], ["ধন্যবাদ", "dhonnobad"], ["হ্যাঁ", "hyan"], ["না", "na"], ["দুঃখিত", "dukkhito"], ["ভালো", "bhalo"]],
      food: [["জল", "jol"], ["চা", "cha"], ["দুধ", "dudh"], ["ভাত", "bhat"], ["নুন", "nun"], ["ফল", "phol"]],
      family: [["মা", "ma"], ["বাবা", "baba"], ["দাদা", "dada"], ["দিদি", "didi"], ["বন্ধু", "bondhu"], ["শিশু", "shishu"]],
      numbers: [["এক", "ek"], ["দুই", "dui"], ["তিন", "tin"], ["চার", "char"], ["পাঁচ", "panch"], ["ছয়", "chhoy"]],
      places: [["বাড়ি", "bari"], ["রাস্তা", "rasta"], ["দোকান", "dokan"], ["গ্রাম", "gram"], ["স্কুল", "skul"], ["বই", "boi"]],
      talk: [["আমার নাম আশা", "amar nam Asha"], ["আপনি কেমন আছেন?", "apni kemon achhen?"], ["আমার জল চাই", "amar jol chai"], ["স্টেশন কোথায়?", "steshon kothay?"], ["আমি বুঝতে পারছি না", "ami bujhte parchhi na"], ["এটার দাম কত?", "etar dam koto?"]],
    },
    ta: {
      name: "Tamil", native: "தமிழ்",
      greet: [["வணக்கம்", "vanakkam"], ["நன்றி", "nandri"], ["ஆம்", "aam"], ["இல்லை", "illai"], ["மன்னிக்கவும்", "mannikkavum"], ["நல்லது", "nalladhu"]],
      food: [["தண்ணீர்", "thanneer"], ["தேநீர்", "theneer"], ["பால்", "paal"], ["சோறு", "soru"], ["உப்பு", "uppu"], ["பழம்", "pazham"]],
      family: [["அம்மா", "amma"], ["அப்பா", "appa"], ["அண்ணன்", "annan"], ["அக்கா", "akka"], ["நண்பன்", "nanban"], ["குழந்தை", "kuzhandhai"]],
      numbers: [["ஒன்று", "ondru"], ["இரண்டு", "irandu"], ["மூன்று", "moondru"], ["நான்கு", "naangu"], ["ஐந்து", "aindhu"], ["ஆறு", "aaru"]],
      places: [["வீடு", "veedu"], ["சாலை", "saalai"], ["கடை", "kadai"], ["கிராமம்", "giraamam"], ["பள்ளி", "palli"], ["புத்தகம்", "puththagam"]],
      talk: [["என் பெயர் ஆஷா", "en peyar Asha"], ["நீங்கள் எப்படி இருக்கிறீர்கள்?", "neengal eppadi irukkireergal?"], ["எனக்குத் தண்ணீர் வேண்டும்", "enakkuth thanneer vendum"], ["நிலையம் எங்கே இருக்கிறது?", "nilaiyam enge irukkiradhu?"], ["எனக்குப் புரியவில்லை", "enakkup puriyavillai"], ["இதன் விலை என்ன?", "idhan vilai enna?"]],
    },
    te: {
      name: "Telugu", native: "తెలుగు",
      greet: [["నమస్కారం", "namaskaaram"], ["ధన్యవాదాలు", "dhanyavaadaalu"], ["అవును", "avunu"], ["కాదు", "kaadu"], ["క్షమించండి", "kshaminchandi"], ["మంచిది", "manchidi"]],
      food: [["నీళ్ళు", "neellu"], ["టీ", "tee"], ["పాలు", "paalu"], ["అన్నం", "annam"], ["ఉప్పు", "uppu"], ["పండు", "pandu"]],
      family: [["అమ్మ", "amma"], ["నాన్న", "naanna"], ["అన్న", "anna"], ["అక్క", "akka"], ["స్నేహితుడు", "snehitudu"], ["బిడ్డ", "bidda"]],
      numbers: [["ఒకటి", "okati"], ["రెండు", "rendu"], ["మూడు", "moodu"], ["నాలుగు", "naalugu"], ["ఐదు", "aidu"], ["ఆరు", "aaru"]],
      places: [["ఇల్లు", "illu"], ["రోడ్డు", "roddu"], ["దుకాణం", "dukaanam"], ["గ్రామం", "graamam"], ["పాఠశాల", "paathashaala"], ["పుస్తకం", "pustakam"]],
      talk: [["నా పేరు ఆశా", "naa peru Asha"], ["మీరు ఎలా ఉన్నారు?", "meeru elaa unnaaru?"], ["నాకు నీళ్ళు కావాలి", "naaku neellu kaavaali"], ["స్టేషన్ ఎక్కడ ఉంది?", "steshan ekkada undi?"], ["నాకు అర్థం కాలేదు", "naaku artham kaaledu"], ["ఇది ఎంత?", "idi enta?"]],
    },
    mr: {
      name: "Marathi", native: "मराठी",
      greet: [["नमस्कार", "namaskaar"], ["धन्यवाद", "dhanyavaad"], ["हो", "ho"], ["नाही", "naahi"], ["माफ करा", "maaf kara"], ["चांगले", "chaangle"]],
      food: [["पाणी", "paani"], ["चहा", "chaha"], ["दूध", "doodh"], ["भात", "bhaat"], ["मीठ", "meeth"], ["फळ", "phal"]],
      family: [["आई", "aai"], ["बाबा", "baba"], ["दादा", "dada"], ["ताई", "taai"], ["मित्र", "mitra"], ["मूल", "mool"]],
      numbers: [["एक", "ek"], ["दोन", "don"], ["तीन", "teen"], ["चार", "chaar"], ["पाच", "paach"], ["सहा", "sahaa"]],
      places: [["घर", "ghar"], ["रस्ता", "rasta"], ["दुकान", "dukaan"], ["गाव", "gaav"], ["शाळा", "shaala"], ["पुस्तक", "pustak"]],
      talk: [["माझे नाव आशा आहे", "maajhe naav Asha aahe"], ["तुम्ही कसे आहात?", "tumhi kase aahaat?"], ["मला पाणी पाहिजे", "mala paani paahije"], ["स्टेशन कुठे आहे?", "steshan kuthe aahe?"], ["मला समजले नाही", "mala samajle naahi"], ["हे कितीला आहे?", "he kitila aahe?"]],
    },
    gu: {
      name: "Gujarati", native: "ગુજરાતી",
      greet: [["નમસ્તે", "namaste"], ["આભાર", "aabhaar"], ["હા", "haa"], ["ના", "naa"], ["માફ કરશો", "maaf karsho"], ["સારું", "saarun"]],
      food: [["પાણી", "paani"], ["ચા", "chaa"], ["દૂધ", "doodh"], ["ભાત", "bhaat"], ["મીઠું", "meethun"], ["ફળ", "phal"]],
      family: [["મા", "maa"], ["પિતા", "pita"], ["મોટો ભાઈ", "moto bhaai"], ["મોટી બહેન", "moti bahen"], ["મિત્ર", "mitra"], ["બાળક", "baalak"]],
      numbers: [["એક", "ek"], ["બે", "be"], ["ત્રણ", "tran"], ["ચાર", "chaar"], ["પાંચ", "paanch"], ["છ", "chha"]],
      places: [["ઘર", "ghar"], ["રસ્તો", "rasto"], ["દુકાન", "dukaan"], ["ગામ", "gaam"], ["શાળા", "shaala"], ["પુસ્તક", "pustak"]],
      talk: [["મારું નામ આશા છે", "maarun naam Asha chhe"], ["તમે કેમ છો?", "tame kem chho?"], ["મને પાણી જોઈએ છે", "mane paani joie chhe"], ["સ્ટેશન ક્યાં છે?", "steshan kyaan chhe?"], ["મને સમજાયું નહીં", "mane samjaayun nahin"], ["આ કેટલાનું છે?", "aa ketlaanun chhe?"]],
    },
    kn: {
      name: "Kannada", native: "ಕನ್ನಡ",
      greet: [["ನಮಸ್ಕಾರ", "namaskaara"], ["ಧನ್ಯವಾದಗಳು", "dhanyavaadagalu"], ["ಹೌದು", "haudu"], ["ಇಲ್ಲ", "illa"], ["ಕ್ಷಮಿಸಿ", "kshamisi"], ["ಒಳ್ಳೆಯದು", "olleyadu"]],
      food: [["ನೀರು", "neeru"], ["ಚಹಾ", "chahaa"], ["ಹಾಲು", "haalu"], ["ಅನ್ನ", "anna"], ["ಉಪ್ಪು", "uppu"], ["ಹಣ್ಣು", "hannu"]],
      family: [["ಅಮ್ಮ", "amma"], ["ಅಪ್ಪ", "appa"], ["ಅಣ್ಣ", "aṇṇa"], ["ಅಕ್ಕ", "akka"], ["ಸ್ನೇಹಿತ", "snehita"], ["ಮಗು", "magu"]],
      numbers: [["ಒಂದು", "ondu"], ["ಎರಡು", "eradu"], ["ಮೂರು", "mooru"], ["ನಾಲ್ಕು", "naalku"], ["ಐದು", "aidu"], ["ಆರು", "aaru"]],
      places: [["ಮನೆ", "mane"], ["ರಸ್ತೆ", "raste"], ["ಅಂಗಡಿ", "angadi"], ["ಹಳ್ಳಿ", "halli"], ["ಶಾಲೆ", "shaale"], ["ಪುಸ್ತಕ", "pustaka"]],
      talk: [["ನನ್ನ ಹೆಸರು ಆಶಾ", "nanna hesaru Asha"], ["ನೀವು ಹೇಗಿದ್ದೀರಿ?", "neevu hegiddeeri?"], ["ನನಗೆ ನೀರು ಬೇಕು", "nanage neeru beku"], ["ನಿಲ್ದಾಣ ಎಲ್ಲಿದೆ?", "nildaana ellide?"], ["ನನಗೆ ಅರ್ಥವಾಗಲಿಲ್ಲ", "nanage arthavaagalilla"], ["ಇದರ ಬೆಲೆ ಎಷ್ಟು?", "idara bele eshtu?"]],
    },
    ml: {
      name: "Malayalam", native: "മലയാളം",
      greet: [["നമസ്കാരം", "namaskaaram"], ["നന്ദി", "nandi"], ["അതെ", "athe"], ["അല്ല", "alla"], ["ക്ഷമിക്കണം", "kshamikkanam"], ["നല്ലത്", "nallathu"]],
      food: [["വെള്ളം", "vellam"], ["ചായ", "chaaya"], ["പാൽ", "paal"], ["ചോറ്", "choru"], ["ഉപ്പ്", "uppu"], ["പഴം", "pazham"]],
      family: [["അമ്മ", "amma"], ["അച്ഛൻ", "achchhan"], ["ചേട്ടൻ", "chettan"], ["ചേച്ചി", "chechi"], ["സുഹൃത്ത്", "suhruthu"], ["കുട്ടി", "kutti"]],
      numbers: [["ഒന്ന്", "onnu"], ["രണ്ട്", "randu"], ["മൂന്ന്", "moonnu"], ["നാല്", "naalu"], ["അഞ്ച്", "anchu"], ["ആറ്", "aaru"]],
      places: [["വീട്", "veedu"], ["റോഡ്", "rodu"], ["കട", "kada"], ["ഗ്രാമം", "graamam"], ["സ്കൂൾ", "skool"], ["പുസ്തകം", "pusthakam"]],
      talk: [["എന്റെ പേര് ആശ എന്നാണ്", "ente peru Asha ennaanu"], ["നിങ്ങൾക്ക് സുഖമാണോ?", "ningalkku sukhamaano?"], ["എനിക്ക് വെള്ളം വേണം", "enikku vellam venam"], ["സ്റ്റേഷൻ എവിടെയാണ്?", "steshan evideyaanu?"], ["എനിക്ക് മനസ്സിലായില്ല", "enikku manassilaayilla"], ["ഇതിന് എത്രയാണ് വില?", "ithinu ethrayaanu vila?"]],
    },
    pa: {
      name: "Punjabi", native: "ਪੰਜਾਬੀ",
      greet: [["ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "sat sri akaal"], ["ਧੰਨਵਾਦ", "dhannvaad"], ["ਹਾਂ", "haan"], ["ਨਹੀਂ", "naheen"], ["ਮਾਫ਼ ਕਰਨਾ", "maaf karna"], ["ਚੰਗਾ", "changa"]],
      food: [["ਪਾਣੀ", "paani"], ["ਚਾਹ", "chaah"], ["ਦੁੱਧ", "duddh"], ["ਚੌਲ", "chaul"], ["ਲੂਣ", "loon"], ["ਫਲ", "phal"]],
      family: [["ਮਾਂ", "maan"], ["ਪਿਤਾ", "pita"], ["ਵੱਡਾ ਭਰਾ", "vadda bhra"], ["ਵੱਡੀ ਭੈਣ", "vaddi bhain"], ["ਦੋਸਤ", "dost"], ["ਬੱਚਾ", "bachcha"]],
      numbers: [["ਇੱਕ", "ikk"], ["ਦੋ", "do"], ["ਤਿੰਨ", "tinn"], ["ਚਾਰ", "chaar"], ["ਪੰਜ", "panj"], ["ਛੇ", "chhe"]],
      places: [["ਘਰ", "ghar"], ["ਸੜਕ", "sarak"], ["ਦੁਕਾਨ", "dukaan"], ["ਪਿੰਡ", "pind"], ["ਸਕੂਲ", "sakool"], ["ਕਿਤਾਬ", "kitaab"]],
      talk: [["ਮੇਰਾ ਨਾਮ ਆਸ਼ਾ ਹੈ", "mera naam Asha hai"], ["ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ?", "tuseen kiven ho?"], ["ਮੈਨੂੰ ਪਾਣੀ ਚਾਹੀਦਾ ਹੈ", "mainoon paani chaheeda hai"], ["ਸਟੇਸ਼ਨ ਕਿੱਥੇ ਹੈ?", "steshan kitthe hai?"], ["ਮੈਨੂੰ ਸਮਝ ਨਹੀਂ ਆਈ", "mainoon samajh naheen aai"], ["ਇਹ ਕਿੰਨੇ ਦਾ ਹੈ?", "ih kinne da hai?"]],
    },
    ur: {
      name: "Urdu", native: "اردو", rtl: true,
      greet: [["آداب", "aadaab"], ["شکریہ", "shukriya"], ["ہاں", "haan"], ["نہیں", "nahin"], ["معاف کیجیے", "maaf keejiye"], ["اچھا", "achchha"]],
      food: [["پانی", "paani"], ["چائے", "chaae"], ["دودھ", "doodh"], ["چاول", "chaaval"], ["نمک", "namak"], ["پھل", "phal"]],
      family: [["ماں", "maan"], ["والد", "waalid"], ["بڑا بھائی", "bara bhaai"], ["بڑی بہن", "bari bahan"], ["دوست", "dost"], ["بچہ", "bachcha"]],
      numbers: [["ایک", "ek"], ["دو", "do"], ["تین", "teen"], ["چار", "chaar"], ["پانچ", "paanch"], ["چھ", "chhe"]],
      places: [["گھر", "ghar"], ["سڑک", "sarak"], ["دکان", "dukaan"], ["گاؤں", "gaaon"], ["اسکول", "iskool"], ["کتاب", "kitaab"]],
      talk: [["میرا نام آشا ہے", "mera naam Asha hai"], ["آپ کیسے ہیں؟", "aap kaise hain?"], ["مجھے پانی چاہیے", "mujhe paani chaahiye"], ["اسٹیشن کہاں ہے؟", "isteshan kahaan hai?"], ["مجھے سمجھ نہیں آیا", "mujhe samajh nahin aaya"], ["یہ کتنے کا ہے؟", "yeh kitne ka hai?"]],
    },
    or: {
      name: "Odia", native: "ଓଡ଼ିଆ",
      greet: [["ନମସ୍କାର", "namaskaara"], ["ଧନ୍ୟବାଦ", "dhanyabaada"], ["ହଁ", "han"], ["ନା", "naa"], ["କ୍ଷମା କରନ୍ତୁ", "kshamaa karantu"], ["ଭଲ", "bhala"]],
      food: [["ପାଣି", "paani"], ["ଚା", "chaa"], ["କ୍ଷୀର", "kheera"], ["ଭାତ", "bhaata"], ["ଲୁଣ", "luna"], ["ଫଳ", "phala"]],
      family: [["ମା", "maa"], ["ବାପା", "baapaa"], ["ଭାଇ", "bhaai"], ["ଅପା", "apaa"], ["ସାଙ୍ଗ", "saanga"], ["ପିଲା", "pilaa"]],
      numbers: [["ଏକ", "eka"], ["ଦୁଇ", "dui"], ["ତିନି", "tini"], ["ଚାରି", "chaari"], ["ପାଞ୍ଚ", "paancha"], ["ଛଅ", "chhaa"]],
      places: [["ଘର", "ghara"], ["ରାସ୍ତା", "raastaa"], ["ଦୋକାନ", "dokaana"], ["ଗାଁ", "gaan"], ["ସ୍କୁଲ", "skul"], ["ବହି", "bahi"]],
      talk: [["ମୋ ନାମ ଆଶା", "mo naama Asha"], ["ଆପଣ କେମିତି ଅଛନ୍ତି?", "aapana kemiti achhanti?"], ["ମୋତେ ପାଣି ଦରକାର", "mote paani darakaara"], ["ଷ୍ଟେସନ କେଉଁଠାରେ ଅଛି?", "steshana keunthaare achhi?"], ["ମୁଁ ବୁଝିପାରିଲି ନାହିଁ", "mun bujhipaarili naahin"], ["ଏହାର ଦାମ କେତେ?", "ehaara daama kete?"]],
    },
    as: {
      name: "Assamese", native: "অসমীয়া",
      greet: [["নমস্কাৰ", "nomoskar"], ["ধন্যবাদ", "dhonyobad"], ["হয়", "hoy"], ["নহয়", "nohoy"], ["ক্ষমা কৰিব", "khyoma koribo"], ["ভাল", "bhal"]],
      food: [["পানী", "pani"], ["চাহ", "sah"], ["গাখীৰ", "gakhir"], ["ভাত", "bhat"], ["নিমখ", "nimokh"], ["ফল", "phol"]],
      family: [["মা", "ma"], ["দেউতা", "deuta"], ["ককাইদেউ", "kokaideu"], ["বাইদেউ", "baideu"], ["বন্ধু", "bondhu"], ["শিশু", "xixu"]],
      numbers: [["এক", "ek"], ["দুই", "dui"], ["তিনি", "tini"], ["চাৰি", "sari"], ["পাঁচ", "pas"], ["ছয়", "soy"]],
      places: [["ঘৰ", "ghor"], ["ৰাস্তা", "rasta"], ["দোকান", "dukan"], ["গাঁও", "gaon"], ["স্কুল", "skul"], ["কিতাপ", "kitap"]],
      talk: [["মোৰ নাম আশা", "mor nam Asha"], ["আপুনি কেনে আছে?", "apuni kene ase?"], ["মোক পানী লাগে", "mok pani lage"], ["ষ্টেচন ক'ত আছে?", "steson kot ase?"], ["মই বুজি পোৱা নাই", "moi buji puwa nai"], ["ইয়াৰ দাম কিমান?", "iyar dam kiman?"]],
    },
    sa: {
      name: "Sanskrit", native: "संस्कृतम्",
      greet: [["नमस्ते", "namaste"], ["धन्यवादः", "dhanyavaadah"], ["आम्", "aam"], ["न", "na"], ["क्षम्यताम्", "kshamyataam"], ["उत्तमम्", "uttamam"]],
      food: [["जलम्", "jalam"], ["चायम्", "chaayam"], ["दुग्धम्", "dugdham"], ["ओदनम्", "odanam"], ["लवणम्", "lavanam"], ["फलम्", "phalam"]],
      family: [["माता", "maataa"], ["पिता", "pitaa"], ["अग्रजः", "agrajah"], ["अग्रजा", "agrajaa"], ["मित्रम्", "mitram"], ["शिशुः", "shishuh"]],
      numbers: [["एकम्", "ekam"], ["द्वे", "dve"], ["त्रीणि", "treeni"], ["चत्वारि", "chatvaari"], ["पञ्च", "pancha"], ["षट्", "shat"]],
      places: [["गृहम्", "griham"], ["मार्गः", "maargah"], ["आपणः", "aapanah"], ["ग्रामः", "graamah"], ["विद्यालयः", "vidyaalayah"], ["पुस्तकम्", "pustakam"]],
      talk: [["मम नाम आशा", "mama naama Aashaa"], ["भवान् कथम् अस्ति?", "bhavaan katham asti?"], ["अहं जलम् इच्छामि", "aham jalam ichchhaami"], ["स्थानकं कुत्र अस्ति?", "sthaanakam kutra asti?"], ["अहं न अवगच्छामि", "aham na avagachchhaami"], ["अस्य मूल्यं किम्?", "asya moolyam kim?"]],
    },
  };

  const api = { UNITS, ACCEPT, COURSES };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Courses = api;
})(typeof self !== "undefined" ? self : this);
