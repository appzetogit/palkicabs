// First-run content of ashwaghosh.in. It is copied into the database once; after that the admin panel owns it.
const t = (en, hi) => ({ en, hi });

export const defaultContent = {
  company: {
    name: 'Ashwaghosh Private Limited',
    shortName: 'Ashwaghosh',
    tagline: t('Building Ideas. Connecting India.', 'विचारों का निर्माण, भारत को जोड़ने का संकल्प।'),
    logo: '/ashwaghosh/logo.webp',
    phone: '9919888155',
    email: 'palkicabs@gmail.com',
    whatsapp: '919919888155',
    instagramHandle: '@prashant_s1111',
    instagramUrl: 'https://www.instagram.com/prashant_s1111/',
    youtubeUrl: '',
    facebookUrl: '',
    linkedinUrl: '',
    address: t('', ''),
    cin: '',
    mapQuery: 'Indore, Madhya Pradesh',
    gaId: '',
  },
  hero: {
    title: t('Building Ideas.', 'विचारों का निर्माण,'),
    highlight: t('Connecting India.', 'भारत को जोड़ने का संकल्प।'),
    script: t('Moving India Forward, One Ride at a Time.', 'हर सफ़र के साथ, आगे बढ़ता भारत।'),
    description: t(
      'Ashwaghosh Private Limited is building technology-driven businesses and innovative solutions to connect people, cities and opportunities. Our goal is to create businesses that make everyday life easier, create meaningful opportunities and contribute to India\'s progress.',
      'अश्वघोष प्राइवेट लिमिटेड लोगों, शहरों और अवसरों को जोड़ने के लिए तकनीक आधारित व्यवसाय और नए समाधान बना रहा है। हमारा लक्ष्य ऐसे व्यवसाय बनाना है जो रोज़मर्रा का जीवन आसान करें, सार्थक अवसर दें और भारत की प्रगति में योगदान करें।',
    ),
    image: '/ashwaghosh/hero.webp',
  },
  about: {
    title: t('About Ashwaghosh', 'अश्वघोष के बारे में'),
    body: t(
      'Ashwaghosh Private Limited is an Indian company founded with a vision to create meaningful businesses through innovation, technology and trust. We believe that a successful company should not only expand its business but also create opportunities and deliver value to society.',
      'अश्वघोष प्राइवेट लिमिटेड एक भारतीय कंपनी है, जिसकी स्थापना नवाचार, तकनीक और विश्वास के साथ सार्थक व्यवसाय बनाने की सोच से हुई है। हमारा मानना है कि एक सफल कंपनी केवल अपना व्यापार ही नहीं बढ़ाती, बल्कि अवसर पैदा करती है और समाज को मूल्य देती है।',
    ),
    body2: t(
      'Our focus is on developing customer-oriented services, building strong business partnerships and creating a sustainable business ecosystem.',
      'हमारा ध्यान ग्राहक-केंद्रित सेवाएँ विकसित करने, मज़बूत व्यावसायिक साझेदारियाँ बनाने और एक टिकाऊ व्यावसायिक तंत्र तैयार करने पर है।',
    ),
    image: '/ashwaghosh/office.webp',
    highlights: [
      { title: t('Innovative Business Group', 'नवाचारी व्यवसाय समूह') },
      { title: t('Building a Better India', 'बेहतर भारत का निर्माण') },
      { title: t('Growth with Trust', 'विश्वास के साथ विकास') },
    ],
  },
  vision: t(
    'To build a trusted Indian enterprise with a strong presence across multiple industries.',
    'एक ऐसी विश्वसनीय भारतीय कंपनी का निर्माण करना, जिसकी पहचान विभिन्न उद्योगों में नवाचार, गुणवत्ता और विश्वास के लिए हो।',
  ),
  mission: t(
    'To create reliable, accessible and innovative services that improve everyday life.',
    'लोगों के दैनिक जीवन को बेहतर बनाने के लिए विश्वसनीय, सुलभ और नवाचारपूर्ण सेवाओं का निर्माण करना।',
  ),
  values: [
    { title: t('Trust', 'विश्वास'), text: t('We keep our word to customers, drivers and partners.', 'ग्राहकों, ड्राइवरों और साझेदारों से किया वादा निभाते हैं।') },
    { title: t('Innovation', 'नवाचार'), text: t('We use technology to solve everyday problems.', 'रोज़मर्रा की समस्याओं को तकनीक से हल करते हैं।') },
    { title: t('Integrity', 'ईमानदारी'), text: t('Honest and transparent in every dealing.', 'हर व्यवहार में सच्चाई और पारदर्शिता।') },
    { title: t('Customer First', 'ग्राहक सर्वोपरि'), text: t('Every decision starts with the customer.', 'हर निर्णय ग्राहक से शुरू होता है।') },
    { title: t('Excellence', 'उत्कृष्टता'), text: t('We keep improving the quality of our work.', 'अपने काम की गुणवत्ता लगातार बेहतर करते हैं।') },
    { title: t('Responsibility', 'ज़िम्मेदारी'), text: t('We grow while giving back to society.', 'समाज को लौटाते हुए आगे बढ़ते हैं।') },
  ],
  brands: [
    {
      name: 'PALKICABS',
      tagline: t('Your Ride, Your City.', 'आपकी सवारी, आपका शहर।'),
      description: t('The flagship mobility brand of Ashwaghosh Private Limited.', 'अश्वघोष प्राइवेट लिमिटेड का प्रमुख मोबिलिटी ब्रांड।'),
      image: '',
      link: '/palkicabs',
    },
  ],
  palkicabs: {
    tagline: t('Your Ride, Your City.', 'आपकी सवारी, आपका शहर।'),
    description: t(
      'PALKICABS is the flagship mobility brand of Ashwaghosh Private Limited.',
      'PALKICABS अश्वघोष प्राइवेट लिमिटेड का प्रमुख मोबिलिटी ब्रांड है।',
    ),
    objective: t(
      'Its objective is to make everyday transportation more convenient and accessible while creating opportunities for drivers, customers and mobility partners.',
      'इसका उद्देश्य रोज़ की यात्रा को अधिक सुविधाजनक और सुलभ बनाना तथा ड्राइवरों, ग्राहकों और मोबिलिटी साझेदारों के लिए अवसर पैदा करना है।',
    ),
    services: [
      { icon: 'bike', title: t('Bike Rides', 'बाइक राइड'), text: t('Quick and affordable rides through city traffic.', 'शहर के ट्रैफ़िक में तेज़ और किफ़ायती सफ़र।') },
      { icon: 'auto', title: t('Auto Rides', 'ऑटो राइड'), text: t('Everyday auto rides at a fair fare.', 'उचित किराए पर रोज़ की ऑटो सवारी।') },
      { icon: 'cab', title: t('Cab Rides', 'कैब राइड'), text: t('Comfortable cabs for city and outstation travel.', 'शहर और शहर से बाहर के लिए आरामदायक कैब।') },
      { icon: 'parcel', title: t('Parcel Services', 'पार्सल सेवा'), text: t('Send parcels across the city with tracking.', 'ट्रैकिंग के साथ शहर भर में पार्सल भेजें।') },
      { icon: 'event', title: t('Event Booking', 'इवेंट बुकिंग'), text: t('Vehicles for weddings and special occasions.', 'शादी और खास मौकों के लिए वाहन।') },
    ],
    websiteUrl: 'https://palkicabs.com',
    androidUrl: '',
    iosUrl: '',
    driverAndroidUrl: '',
    image: '/ashwaghosh/hero.webp',
  },
  founder: {
    name: 'Prashant Vishwakarma',
    role: t('Founder & Chief Executive Officer', 'संस्थापक एवं मुख्य कार्यकारी अधिकारी'),
    photo: '/ashwaghosh/founder.webp',
    bio: t(
      'Every meaningful journey begins with an idea and the courage to turn that idea into reality.\n\nWith a vision to build a technology-driven Indian enterprise, Prashant Vishwakarma founded Ashwaghosh Private Limited with the belief that innovation, trust and customer-focused solutions can create meaningful change.\n\nThrough PALKICABS, the company\'s flagship mobility brand, he aims to make everyday transportation more accessible and convenient while creating opportunities for drivers, local businesses and mobility partners.\n\nHis long-term vision is to develop Ashwaghosh into a trusted Indian business group with a strong presence across multiple sectors.',
      'हर सार्थक यात्रा एक विचार और उसे हकीकत में बदलने के साहस से शुरू होती है।\n\nतकनीक आधारित भारतीय उद्यम बनाने की सोच के साथ प्रशांत विश्वकर्मा ने अश्वघोष प्राइवेट लिमिटेड की स्थापना की। उनका विश्वास है कि नवाचार, भरोसा और ग्राहक-केंद्रित समाधान सार्थक बदलाव ला सकते हैं।\n\nकंपनी के प्रमुख मोबिलिटी ब्रांड PALKICABS के माध्यम से उनका लक्ष्य रोज़ की यात्रा को सुलभ और सुविधाजनक बनाना तथा ड्राइवरों, स्थानीय व्यवसायों और मोबिलिटी साझेदारों के लिए अवसर पैदा करना है।\n\nउनकी दीर्घकालिक सोच अश्वघोष को अनेक क्षेत्रों में मज़बूत उपस्थिति वाला एक विश्वसनीय भारतीय व्यवसाय समूह बनाना है।',
    ),
    quote: t(
      'Our goal is not just to build a company, but to build an institution that creates opportunities, earns trust and makes a difference.',
      'हमारा लक्ष्य केवल एक कंपनी बनाना नहीं, बल्कि ऐसी संस्था बनाना है जो अवसर पैदा करे, भरोसा कमाए और बदलाव लाए।',
    ),
  },
  partnership: {
    intro: t('Let\'s grow together. Partner with us for a smarter and stronger tomorrow.', 'आइए साथ बढ़ें। एक बेहतर और मज़बूत कल के लिए हमारे साझेदार बनें।'),
    partnerTypes: [
      { title: t('Business Partners', 'व्यावसायिक साझेदार'), text: t('Take our services to your city or market.', 'हमारी सेवाओं को अपने शहर या बाज़ार तक ले जाएँ।') },
      { title: t('Fleet Owners', 'फ्लीट मालिक'), text: t('Put your vehicles to work on PALKICABS.', 'अपने वाहन PALKICABS पर लगाएँ।') },
      { title: t('Corporate Clients', 'कॉर्पोरेट ग्राहक'), text: t('Travel and delivery for your teams and business.', 'आपकी टीम और व्यवसाय के लिए यात्रा और डिलीवरी।') },
      { title: t('Strategic Partners', 'रणनीतिक साझेदार'), text: t('Build new services together.', 'साथ मिलकर नई सेवाएँ बनाएँ।') },
      { title: t('Investors', 'निवेशक'), text: t('Be part of our long-term growth story.', 'हमारी दीर्घकालिक विकास यात्रा का हिस्सा बनें।') },
    ],
  },
  careers: {
    intro: t('Be a part of our journey. Explore exciting career opportunities.', 'हमारी यात्रा का हिस्सा बनें। करियर के रोमांचक अवसर देखें।'),
    departments: [
      t('Operations', 'संचालन'), t('Technology', 'तकनीक'), t('Marketing', 'मार्केटिंग'), t('Human Resources', 'मानव संसाधन'),
      t('Customer Support', 'ग्राहक सहायता'), t('Business Development', 'व्यवसाय विकास'), t('City Management', 'सिटी मैनेजमेंट'),
    ],
    jobs: [],
  },
  news: [],
  legal: {
    privacy: t(
      'We collect only the details you send us through the forms on this website (such as name, phone, email, city, message and resume) and use them to reply to your enquiry or process your application.\n\nWe do not sell your information. It is shared only with our team and service providers who need it, or when the law requires it.\n\nTo see, correct or delete your information, write to the email address on the Contact page.',
      'हम केवल वही जानकारी लेते हैं जो आप इस वेबसाइट के फ़ॉर्म से भेजते हैं (जैसे नाम, फ़ोन, ईमेल, शहर, संदेश और रिज़्यूमे), और उसका उपयोग आपको उत्तर देने या आपके आवेदन पर काम करने के लिए करते हैं।\n\nहम आपकी जानकारी बेचते नहीं हैं। यह केवल हमारी टीम और आवश्यक सेवा प्रदाताओं के साथ, या कानून के अनुसार साझा की जाती है।\n\nअपनी जानकारी देखने, सुधारने या हटाने के लिए संपर्क पेज पर दिए ईमेल पर लिखें।',
    ),
    terms: t(
      'The content of this website is for general information about Ashwaghosh Private Limited and its brands. The company may change it at any time.\n\nNames, logos and content on this website belong to their owners and may not be used without permission.\n\nUse of PALKICABS services is governed by the terms shown in the PALKICABS app and website.',
      'इस वेबसाइट की सामग्री अश्वघोष प्राइवेट लिमिटेड और उसके ब्रांड के बारे में सामान्य जानकारी के लिए है। कंपनी इसे कभी भी बदल सकती है।\n\nइस वेबसाइट के नाम, लोगो और सामग्री उनके स्वामियों के हैं; बिना अनुमति उपयोग न करें।\n\nPALKICABS सेवाओं का उपयोग PALKICABS ऐप और वेबसाइट पर दी गई शर्तों के अधीन है।',
    ),
    refund: t(
      'This corporate website does not sell anything or take payments.\n\nCancellations and refunds for PALKICABS bookings follow the policy shown in the PALKICABS app at the time of booking. For help with a booking, contact customer support with your booking ID.',
      'यह कॉर्पोरेट वेबसाइट कोई बिक्री या भुगतान नहीं करती।\n\nPALKICABS बुकिंग का रद्दीकरण और रिफ़ंड, बुकिंग के समय PALKICABS ऐप में दिखाई गई नीति के अनुसार होता है। सहायता के लिए अपनी बुकिंग आईडी के साथ ग्राहक सहायता से संपर्क करें।',
    ),
    grievance: t(
      'If you have a complaint or need support, call us or write to the email address on the Contact page. Please include your name, phone number, booking ID (if any) and a short description.\n\nWe will acknowledge your complaint and work to resolve it as early as possible.',
      'शिकायत या सहायता के लिए संपर्क पेज पर दिए नंबर पर कॉल करें या ईमेल लिखें। अपना नाम, फ़ोन नंबर, बुकिंग आईडी (यदि हो) और संक्षिप्त विवरण ज़रूर दें।\n\nहम आपकी शिकायत की पावती देंगे और जल्द से जल्द समाधान करेंगे।',
    ),
  },
};

// Blank entry for each list, so the admin panel can add a row even when a list is empty.
const blank = t('', '');
export const itemTemplates = {
  highlights: { title: blank },
  values: { title: blank, text: blank },
  brands: { name: '', tagline: blank, description: blank, image: '', link: '' },
  services: { icon: 'cab', title: blank, text: blank },
  partnerTypes: { title: blank, text: blank },
  departments: blank,
  jobs: { title: blank, department: '', location: '', type: 'Full-time', description: blank },
  news: { title: blank, category: 'Announcement', date: '', summary: blank, body: blank, image: '' },
};
