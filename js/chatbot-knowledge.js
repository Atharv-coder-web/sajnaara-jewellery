/* SAJNAARA JEWELLERY: shopping assistant language and vocabulary.
   Keep this file separate from the engine so wording and synonyms can be
   improved without changing matching logic. Product facts always come from
   the live Sajnaara catalogue and policy page, never from this file. */
(function(root,factory){
  "use strict";
  var data=factory();
  if(typeof module==="object"&&module.exports) module.exports=data;
  else { root.Sajnaara=root.Sajnaara||{}; root.Sajnaara.chatbotKnowledge=data; }
})(typeof window!=="undefined"?window:globalThis,function(){
  "use strict";
  return Object.freeze({
    version:2,
    categories:{
      earrings:["earring","earrings","ear ring","earings","jhumka","jhumkas","jhumki","chandbali","bali","stud","studs","dangler","danglers","karnphool","झुमका","झुमके","झुमकी","बाली","बालियां","कान की बाली","कर्णफूल","ईयररिंग","चांदबाली"],
      bangles:["bangle","bangles","kada","kadas","chudi","chudiya","churiyan","kangan","kangna","चूड़ी","चूड़ियां","चूड़ियाँ","कड़ा","कड़े","कंगन","बैंगल"],
      bracelets:["bracelet","bracelets","cuff","ब्रेसलेट","ब्रेसलेट्स"],
      rings:["ring","rings","anguthi","angoothi","अंगूठी","अंगूठियां","रिंग"],
      "hair-accessories":["hair clip","hair clips","hairclip","clip","clips","pin","pins","juda","jooda","maang tikka","mang tikka","hairband","hair band","headband","scrunchie","जूड़ा","टीका","मांग टीका","हेयर क्लिप","क्लिप"]
    },
    occasions:{
      wedding:["wedding","bridal","bride","shaadi","shadi","dulhan","marriage","vivah","sangeet","reception","engagement","शादी","विवाह","दुल्हन","सगाई","संगीत"],
      festive:["festival","festive","diwali","deepavali","dussehra","navratri","durga puja","puja","eid","karwa chauth","teej","rakhi","tyohar","त्योहार","दिवाली","नवरात्रि","पूजा"],
      party:["party","parties","evening","cocktail","night out","dinner","पार्टी"],
      everyday:["everyday","daily","daily wear","office","work","casual","college","regular","rozana","roz","रोज","रोजाना","ऑफिस"],
      gift:["gift","gifts","gifting","present","birthday","anniversary","tohfa","uphaar","तोहफा","उपहार","गिफ्ट","जन्मदिन"]
    },
    styles:{
      traditional:["traditional","ethnic","desi","indian","paramparik","पारंपरिक","परंपरागत","एथनिक"],
      modern:["modern","contemporary","western","trendy","minimal","minimalist","dainty","delicate","sleek","आधुनिक","मॉडर्न"],
      statement:["statement","bold","heavy","big","large","chunky","showstopper","भारी","बड़ा","स्टेटमेंट"]
    },
    sort:{
      cheap:["cheap","cheapest","affordable","inexpensive","budget friendly","economical","lowest price","low price","pocket friendly","sasta","sasti","saste","सस्ता","सस्ती","किफायती","कम दाम"],
      premium:["premium","luxury","luxurious","expensive","costly","high end","priciest","महंगा","महंगी","प्रीमियम"],
      newest:["new","newest","latest","new arrival","new arrivals","just in","naya","nayi","नया","नई","नवीनतम"],
      best:["bestseller","bestsellers","best seller","best selling","popular","trending","top","favourite","favorite","most loved","लोकप्रिय","बेस्टसेलर"],
      sale:["sale","discount","discounted","offer","offers","deal","deals","छूट","डिस्काउंट","ऑफर","सेल"]
    },
    follow:{
      more:["more","another","others","other","else","next","show more","more options","anything else","something else","aur","और","दूसरे"],
      cheaper:["cheaper","less expensive","lower price","lower","cheap ones","sasta","sasti","सस्ता","सस्ती","कम कीमत"],
      costlier:["costlier","more expensive","pricier","higher","महंगा","महंगी"]
    },
    intents:{
      greet:["hi","hii","hello","hey","namaste","namaskar","नमस्ते","नमस्कार","हेलो","हाय"],
      thanks:["thanks","thank you","thx","shukriya","dhanyavad","धन्यवाद","शुक्रिया"],
      bye:["bye","goodbye","see you","alvida","फिर मिलेंगे"],
      help:["help","what can you do","how can you help","options","menu","madad","मदद"],
      identity:["who are you","are you a bot","are you human","are you ai","robot","bot","आप कौन हैं","क्या आप इंसान हैं","क्या आप बॉट हैं"]
    },
    detail:{
      material:["material","made of","made from","metal","stones","kis cheez","बना","मटेरियल"],
      colour:["colour","color","shade","rang","रंग"],
      size:["size","length","width","dimension","measurement","how big","how long","fit","साइज़","साइज"],
      price:["price","cost","how much","kitne ka","rate","कीमत","दाम","कितने का"],
      stock:["stock","available","availability","in stock","sold out","उपलब्ध"],
      about:["about","details","detail","tell me more","describe","info","features","बताओ","जानकारी"]
    },
    topics:{
      returns:["return","returns","refund","refunds","exchange","replace","replacement","cancel","cancellation","money back","damaged","broken","wrong item","वापसी","रिफंड","रिटर्न","एक्सचेंज"],
      delivery:["deliver","delivery","shipping","shipped","courier","dispatch","tracking","track order","how long","kitne din","kab tak","kab milega","delivery charge","shipping charge","pincode","डिलीवरी","शिपिंग","कितने दिन","कब तक"],
      payment:["pay","payment","upi","gpay","google pay","phonepe","paytm","credit card","debit card","netbanking","cod","cash on delivery","भुगतान","पेमेंट","यूपीआई"],
      privacy:["privacy","personal data","my data","data safe","cookies","गोपनीयता","प्राइवेसी"],
      care:["care","clean","cleaning","tarnish","polish","storage","rust","maintain","wash","perfume","देखभाल","सफाई","कैसे रखें"],
      contact:["contact","call","phone","mobile number","whatsapp number","email","address","location","visit","timing","hours","support","संपर्क","फोन","नंबर","पता","ईमेल"],
      order:["how to order","place order","order","checkout","cart","how to buy","purchase","order kaise","kaise order","ऑर्डर","कैसे मंगाएं","खरीद"],
      brand:["about sajnaara","about the brand","who is sajnaara","what do you sell","brand","सजनारा"],
      claims:["allergy","allergic","skin","nickel","lead","waterproof","anti tarnish","warranty","guarantee","real gold","original","genuine","authentic","gold plated","hallmark","quality","durable","एलर्जी","असली","गारंटी"]
    },
    stopwords:["a","an","the","i","me","my","we","you","your","is","are","am","do","does","did","can","could","would","will","please","pls","show","give","find","get","want","need","looking","suggest","recommend","tell","any","some","something","anything","one","ones","piece","pieces","item","items","product","products","design","collection","options","available","for","to","of","in","on","at","by","with","from","and","or","but","also","only","just","that","this","these","those","it","what","which","how","when","where","why","about","around","nearly","roughly","between","under","below","above","over","within","upto","up","max","min","budget","price","prices","cost","rs","rupee","rupees","inr","like","similar","matching","same","next","another","else","other","ke","ka","ki","ko","se","me","mein","mai","hai","hain","kya","aap","mujhe","chahiye","chaiye","dikhao","batao","andar","tak","kam","neeche","upar","zyada","lagbhag","karib","ek","koi","kuch","mere","meri","mera","liye","wala","wali","wale","bhi","aur","ya","nahi","ho","kaise","kitne","kitna","kitni"],
    texts:{
      en:{
        welcome:"Welcome to SAJNAARA JEWELLERY. I'm an automated, rule-based shopping assistant. I can search the catalogue by jewellery type, budget, occasion or style, and answer questions using the information published on this website.",
        greet:"Hello! What are you looking for today? Try a jewellery type, budget or occasion.",
        thanks:"You're welcome. Happy browsing!",
        bye:"Thank you for visiting SAJNAARA JEWELLERY.",
        identity:"I'm SAJNAARA's automated, rule-based shopping assistant. I am not a person or a generative AI model.",
        help:"Try requests such as “earrings under ₹500”, “traditional jewellery for a wedding”, “show cheaper options”, “what is this made of?” or “what is your return policy?”.",
        empty:"Type a jewellery type, budget or question to get started.",
        fallback:"I couldn't confidently understand that. Try a product type, a budget, an occasion or a question about our published policies.",
        noResults:"I couldn't find matching pieces in the current catalogue.",
        results:"I found {n} matching {piece}.",
        more:"Here are more matching pieces.",
        noMore:"That's all the matching pieces in this catalogue.",
        preview:"This website is currently in catalogue-preview mode. These are sample listings, not confirmed live stock. Ordering is not enabled yet.",
        policy:"According to the information published on our website:",
        unconfirmed:"The website doesn't publish a confirmed answer to that. Please check with our team on WhatsApp.",
        detailMissing:"That detail isn't listed for this piece, so I won't guess.",
        whatsapp:"Hello Sajnaara Jewellery, I have a question about your catalogue:"
      },
      hi:{
        welcome:"नमस्ते! SAJNAARA JEWELLERY में आपका स्वागत है। मैं एक स्वचालित, नियम-आधारित शॉपिंग असिस्टेंट हूँ। मैं कैटलॉग में गहनों के प्रकार, बजट, अवसर और स्टाइल के अनुसार खोज सकता हूँ।",
        greet:"नमस्ते! आप किस तरह के गहने देखना चाहते हैं? प्रकार, बजट या अवसर बताइए।",
        help:"आप लिख सकते हैं: “500 रुपये के अंदर झुमके”, “शादी के लिए पारंपरिक गहने”, “सस्ते विकल्प दिखाओ” या “रिटर्न पॉलिसी क्या है?”",
        empty:"शुरू करने के लिए गहने का प्रकार, बजट या अपना सवाल लिखें।",
        fallback:"मैं आपका सवाल ठीक से नहीं समझ पाया। गहने का प्रकार, बजट, अवसर या पॉलिसी से जुड़ा सवाल लिखकर देखें।",
        noResults:"मौजूदा कैटलॉग में इससे मेल खाते गहने नहीं मिले।",
        results:"आपके लिए {n} विकल्प मिले।",
        more:"ये कुछ और मिलते-जुलते विकल्प हैं।",
        noMore:"इस कैटलॉग में और मिलते-जुलते विकल्प नहीं हैं।",
        preview:"यह वेबसाइट अभी कैटलॉग प्रीव्यू मोड में है। ये नमूना प्रोडक्ट हैं, उपलब्ध स्टॉक की पुष्टि नहीं। फिलहाल ऑर्डर चालू नहीं हैं।",
        policy:"वेबसाइट पर दी गई जानकारी के अनुसार:",
        unconfirmed:"वेबसाइट पर इसकी पक्की जानकारी उपलब्ध नहीं है। कृपया WhatsApp पर हमारी टीम से पूछें।",
        detailMissing:"इस प्रोडक्ट की यह जानकारी वेबसाइट पर नहीं दी गई है, इसलिए मैं अनुमान नहीं लगाऊँगा।"
      }
    }
  });
});