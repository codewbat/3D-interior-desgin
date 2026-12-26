// ============================================================================
// HINDI INTERFACE
// The app keeps writing English. While Hindi is on, one MutationObserver swaps
// every new piece of text on the page for its Hindi, and remembers the English
// so switching back is exact. In English nothing here runs.
//
// To add texts of a new feature: add a line under its area in HINDI. In a key,
//   {}  is any text, translated by itself    {#} is a number, price or length
//   {=} is text of the user, never touched
// The Hindi uses {} in the same order, or {1} {2} to change the order.
// Capital letters, and a plural "s" on a text without slots, need no second entry.
// Text that must stay as it is: put data-no-translate on its element.
// ============================================================================
const HINDI = {
  general: {
    'AI 3D Room Designer': 'AI 3D रूम डिज़ाइनर',
    'Close': 'बंद करें', 'Copy': 'कॉपी', 'Apply': 'लागू करें', 'Save': 'सेव करें', 'Undo': 'वापस लें', 'Redo': 'फिर से करें', 'Delete': 'हटाएं', 'Remove': 'हटाएं', 'Done': 'हो गया', 'Done!': 'हो गया!', 'Lock': 'लॉक',
    'Undo (Ctrl+Z)': 'वापस लें (Ctrl+Z)', 'Redo (Ctrl+Y)': 'फिर से करें (Ctrl+Y)', 'None': 'नहीं है', 'All': 'सभी', 'Total': 'कुल', 'of': '/', 'and': 'और',
    'Language': 'भाषा', 'Undone': 'वापस ले लिया', 'Redone': 'फिर से कर दिया', 'Nothing to undo': 'वापस लेने को कुछ नहीं है', 'Nothing to redo': 'फिर से करने को कुछ नहीं है',
    'Saving': 'सेव हो रहा है', 'Saved on this device': 'इसी डिवाइस पर सेव है', 'Not saved: storage is full or blocked': 'सेव नहीं हुआ: स्टोरेज भर गया है या बंद है',
    '{#} × {}': '{1} × {2}', '{} removed': '{} हटा दिया', '{} added': '{} जोड़ दिया', 'Removed': 'हटा दिया', 'Failed to fetch': 'सर्वर से संपर्क नहीं हुआ'
  },

  header: {
    'Your designs and new rooms': 'आपके डिज़ाइन और नए कमरे', 'Design name': 'डिज़ाइन का नाम', 'See what the total is made of': 'देखें कुल खर्च किस-किस का है', 'Tools': 'टूल',
    'Add': 'जोड़ें', 'Room': 'कमरा', 'Decor': 'सजावट', 'Themes': 'थीम', 'AI model': 'AI मॉडल', 'Share': 'शेयर',
    'Add furniture, doors, lights': 'फ़र्नीचर, दरवाज़े, लाइट जोड़ें', 'Room size, walls and floor': 'कमरे का साइज़, दीवारें और फ़र्श', 'Hall chairs, cloth and curtains': 'हॉल की कुर्सियां, कपड़ा और पर्दे',
    'Colour themes': 'कलर थीम', 'Make a new 3D model from words': 'लिखकर नया 3D मॉडल बनाएं', 'Photo, PDF, link, files': 'फ़ोटो, PDF, लिंक, फ़ाइलें',
    '{#} over': '{} ज़्यादा', '{#} left': '{} बाकी', 'Over by {#}': '{} ज़्यादा'
  },

  view: {
    'View': 'व्यू', 'Camera': 'कैमरा', 'Lighting': 'लाइटिंग', 'Show': 'दिखाएं', 'In this room': 'इस कमरे में',
    'Aisle': 'रास्ता', 'Stage': 'स्टेज', 'Table': 'टेबल', 'Corner': 'कोने से', 'From above': 'ऊपर से', 'Floor plan': 'फ़्लोर प्लान', 'Inside': 'अंदर से',
    'Warm gold': 'सुनहरी', 'Daylight': 'दिन की रोशनी', 'Royal': 'रॉयल', 'Midnight': 'आधी रात',
    'Ceiling and lights': 'छत और लाइट', 'Walls': 'दीवारें', 'Floor grid': 'फ़र्श पर ग्रिड',
    'Size': 'साइज़', 'Floor area': 'फ़र्श का एरिया', 'Seating': 'बैठक', 'Curtains': 'पर्दे', 'Tablecloth': 'मेज़पोश', 'Added items': 'जोड़ा गया सामान', 'Items': 'सामान', 'Seats': 'सीटें',
    '{#} tables, {#} chairs': '{} टेबल, {} कुर्सियां'
  },

  rooms: {
    'Banquet hall': 'बैंक्वेट हॉल', 'Weddings, receptions, conferences': 'शादी, रिसेप्शन, कॉन्फ़्रेंस', 'Office': 'ऑफ़िस', 'Desks, meeting space, reception': 'डेस्क, मीटिंग की जगह, रिसेप्शन',
    'Living room': 'लिविंग रूम', 'Sofa, TV, dining corner': 'सोफ़ा, टीवी, खाने की जगह', 'Bedroom': 'बेडरूम', 'Bed, wardrobe, dressing table': 'बेड, अलमारी, ड्रेसिंग टेबल',
    'Cafe': 'कैफ़े', 'Counter, tables, bar stools': 'काउंटर, टेबल, बार स्टूल', 'Kitchen': 'रसोई', 'Counter, fridge, shelves': 'काउंटर, फ़्रिज, शेल्फ़', 'Bathroom': 'बाथरूम', 'Toilet, basin, shower': 'टॉयलेट, बेसिन, शावर', 'Custom room': 'अपना कमरा', 'Start empty, set your own size': 'खाली कमरे से शुरू करें, साइज़ खुद चुनें',
    'What are you designing?': 'आप क्या डिज़ाइन कर रहे हैं?', 'Your designs': 'आपके डिज़ाइन', 'Designs are kept in this browser. Use Share to move one to another device.': 'डिज़ाइन इसी ब्राउज़र में रहते हैं। दूसरे डिवाइस पर ले जाने के लिए शेयर का इस्तेमाल करें।',
    '{}, open now': '{}, अभी खुला है', 'Make a copy': 'कॉपी बनाएं', 'Copy {=}': '{} की कॉपी बनाएं', 'Delete {=}': '{} हटाएं', 'Delete “{=}”? This cannot be undone.': '“{}” को हटाएं? यह वापस नहीं आएगा।',
    'New design: {}': 'नया डिज़ाइन: {}', 'Could not open it': 'नहीं खुल पाया', 'This is not a design.': 'यह डिज़ाइन नहीं है।', 'This design uses an unknown room type.': 'इस डिज़ाइन का कमरा यह ऐप नहीं पहचानता।',
    'Design opened': 'डिज़ाइन खुल गया', 'It came from a link and is now a copy of your own.': 'यह लिंक से आया है और अब यह आपकी अपनी कॉपी है।', 'Link not opened': 'लिंक नहीं खुला', 'The design link is broken or incomplete.': 'डिज़ाइन का लिंक खराब या अधूरा है।'
  },

  // Home from a plan: planread.js, planscreen.js, home.js
  plan: {
    'Home from a plan': 'नक्शे से घर', 'Upload a PDF or photo of the plan': 'नक्शे की PDF या फ़ोटो अपलोड करें', 'Check the plan': 'नक्शा जांचें', 'Change the plan': 'नक्शा बदलें', 'Another file': 'दूसरी फ़ाइल',
    'Drop a floor plan here': 'घर का नक्शा यहां छोड़ें', 'PDF up to 30 MB, PNG or JPG up to 20 MB': 'PDF 30 MB तक, PNG या JPG 20 MB तक', 'Choose a file': 'फ़ाइल चुनें', 'The file stays on this device.': 'फ़ाइल इसी डिवाइस पर रहती है।',
    'Opening the file': 'फ़ाइल खुल रही है', 'Opening the page': 'पेज खुल रहा है', 'Reading the walls': 'दीवारें पढ़ी जा रही हैं', 'Reading the names of the rooms': 'कमरों के नाम पढ़े जा रहे हैं', 'Skip': 'छोड़ें',
    'Which page has the plan?': 'नक्शा किस पेज पर है?', 'Pages': 'पेज', 'Page {#}': 'पेज {}', 'Showing {#} of {#} pages.': '{2} में से {1} पेज दिख रहे हैं।', 'Show more pages': 'और पेज दिखाएं', 'Read this page': 'यह पेज पढ़ें',
    'This file is empty.': 'यह फ़ाइल खाली है।', 'This file is larger than 30 MB.': 'यह फ़ाइल 30 MB से बड़ी है।', 'This picture is larger than 20 MB.': 'यह फ़ोटो 20 MB से बड़ी है।', 'This is not a PDF, PNG or JPG file.': 'यह PDF, PNG या JPG फ़ाइल नहीं है।',
    'This picture has too many dots. Save it smaller and try again.': 'यह फ़ोटो बहुत बड़ी है। छोटी करके फिर कोशिश करें।', 'This picture is damaged and cannot be opened.': 'यह फ़ोटो खराब है और नहीं खुल सकती।',
    'The file could not be opened. Try another file, or a picture of the plan.': 'फ़ाइल नहीं खुली। दूसरी फ़ाइल या नक्शे की फ़ोटो लगाएं।',
    'PDFs need the internet the first time, and it could not be reached. Try again, or use a picture of the plan.': 'PDF के लिए पहली बार इंटरनेट चाहिए, जो नहीं मिला। फिर कोशिश करें या नक्शे की फ़ोटो लगाएं।',
    'This PDF is locked with a password. Save a copy without the password and try again.': 'इस PDF पर पासवर्ड लगा है। बिना पासवर्ड की कॉपी सेव करके फिर कोशिश करें।', 'This PDF is damaged and cannot be opened.': 'यह PDF खराब है और नहीं खुल सकती।', 'This PDF has no pages.': 'इस PDF में कोई पेज नहीं है।',
    'This page could not be drawn. Try another page, or a picture of the plan.': 'यह पेज नहीं दिख पाया। दूसरा पेज या नक्शे की फ़ोटो लगाएं।', 'There is nothing to see on this page.': 'इस पेज पर कुछ नहीं है।',
    'This picture cannot be read.': 'यह फ़ोटो पढ़ी नहीं जा सकती।', 'This picture takes too long to read. Draw the walls on it, or use a cleaner picture.': 'यह फ़ोटो पढ़ने में बहुत समय लग रहा है। इस पर दीवारें बनाएं या साफ़ फ़ोटो लगाएं।',
    'This picture has too many lines for a plan. Draw the walls on it, or use a cleaner picture.': 'नक्शे के हिसाब से इस फ़ोटो में बहुत लाइनें हैं। इस पर दीवारें बनाएं या साफ़ फ़ोटो लगाएं।', 'The names in the picture were not read. That needs the internet the first time.': 'फ़ोटो में लिखे नाम नहीं पढ़े गए। इसके लिए पहली बार इंटरनेट चाहिए।',
    'Tools': 'टूल', 'Select': 'चुनें', 'Wall': 'दीवार', 'Room line': 'कमरे की लाइन', 'Door': 'दरवाज़ा', 'Window': 'खिड़की', 'Opening': 'खुला रास्ता', 'Measure': 'नापें',
    'Click a wall, door or window to change it.': 'बदलने के लिए दीवार, दरवाज़े या खिड़की पर क्लिक करें।', 'Drag to draw a wall.': 'दीवार बनाने के लिए खींचें।', 'Drag across an open area to make two rooms of it.': 'खुली जगह के दो कमरे बनाने के लिए बीच में लाइन खींचें।',
    'Click a wall to put a door there, or click a window to make it a door.': 'दरवाज़ा लगाने के लिए दीवार पर क्लिक करें; खिड़की पर क्लिक करने से वह दरवाज़ा बनेगी।', 'Click a wall to put a window there, or click a door to make it a window.': 'खिड़की लगाने के लिए दीवार पर क्लिक करें; दरवाज़े पर क्लिक करने से वह खिड़की बनेगा।',
    'Click a wall to open a passage there, or click a door to take only the door out.': 'रास्ता खोलने के लिए दीवार पर क्लिक करें; दरवाज़े पर क्लिक करने से सिर्फ़ दरवाज़ा हटेगा।', 'Drag along something you know the length of.': 'जिस चीज़ की लंबाई पता हो, उस पर लाइन खींचें।', 'Drag from one end to the other.': 'एक सिरे से दूसरे सिरे तक खींचें।', 'Drag from where it starts to where it ends.': 'शुरू से अंत तक खींचें।', 'Click on a wall.': 'दीवार पर क्लिक करें।',
    'Zoom in': 'बड़ा करें', 'Zoom out': 'छोटा करें', 'Show the whole plan': 'पूरा नक्शा दिखाएं', 'Plan. The lists beside it hold the same rooms, walls and doors.': 'नक्शा। यही कमरे, दीवारें और दरवाज़े साथ की सूची में भी हैं।',
    'No walls were found. Draw them on the picture.': 'दीवारें नहीं मिलीं। फ़ोटो पर बनाएं।', 'No closed room yet. Draw the walls that are missing.': 'अभी कोई बंद कमरा नहीं है। जो दीवारें छूटी हैं, उन्हें बनाएं।', 'Draw walls': 'दीवारें बनाएं', 'The size is not known yet. Measure one thing you know the length of.': 'साइज़ अभी पता नहीं है। जिस चीज़ की लंबाई पता हो, उसे नापें।',
    'Check {#} door': '{} दरवाज़ा जांचें', 'Check {#} doors': '{} दरवाज़े जांचें', 'Check {#} window': '{} खिड़की जांचें', 'Check {#} windows': '{} खिड़कियां जांचें', 'Check {#} opening': '{} खुला रास्ता जांचें', 'Check {#} openings': '{} खुले रास्ते जांचें', 'Check {#} room type': '{} कमरे का प्रकार जांचें', 'Check {#} room types': '{} कमरों के प्रकार जांचें',
    '“{=}” is open to the outside. Close it with a wall.': '“{}” बाहर की तरफ़ खुला है। दीवार से बंद करें।', '“{=}” has no door.': '“{}” में दरवाज़ा नहीं है।', 'The type is a guess.': 'प्रकार अंदाज़े से है।', 'Choose what each room is, or it stays empty.': 'हर कमरे का प्रकार चुनें, वरना वह खाली रहेगा।',
    'Rooms': 'कमरे', '{#} room': '{} कमरा', '{#} rooms': '{} कमरे', '{#} room, {#}': '{} कमरा, {}', '{#} rooms, {#}': '{} कमरे, {}', 'Room name': 'कमरे का नाम', 'Room type': 'कमरे का प्रकार', 'Room {#}': 'कमरा {}', 'Bathroom': 'बाथरूम', 'Other room': 'दूसरा कमरा',
    'Two names in one open area. Draw a room line or a wall between them to get two rooms.': 'एक ही खुली जगह में दो नाम हैं। दो कमरे चाहिए तो बीच में लाइन या दीवार बनाएं।', 'Draw a room line': 'कमरे की लाइन बनाएं', 'Doors, windows and openings': 'दरवाज़े, खिड़कियां और खुले रास्ते',
    'Wall {#}': 'दीवार {}', 'Door {#}': 'दरवाज़ा {}', 'Window {#}': 'खिड़की {}', 'Opening {#}': 'खुला रास्ता {}', 'Not sure, please check': 'पक्का नहीं, जांच लें', 'Add door': 'दरवाज़ा जोड़ें', 'Add window': 'खिड़की जोड़ें', 'Add opening': 'खुला रास्ता जोड़ें', 'Kind': 'प्रकार', 'Width in {}': 'चौड़ाई ({})', 'This is right': 'यह सही है',
    'Set real length': 'असली लंबाई डालें', 'How long is this really?': 'यह असल में कितना लंबा है?', 'Real length': 'असली लंबाई', 'Unit': 'इकाई', 'Set': 'लगाएं', "Type a length, such as 12'6\" or 3.8 m.": "लंबाई लिखें, जैसे 12'6\" या 3.8 m।", 'Size set.': 'साइज़ लग गया।', 'Size set. If the rooms still look wrong, measure in the other direction too.': 'साइज़ लग गया। कमरे अब भी गलत लगें तो दूसरी दिशा में भी नापें।',
    'Name of the home': 'घर का नाम', 'My home': 'मेरा घर', 'Add basic furniture': 'ज़रूरी फ़र्नीचर लगाएं', 'Make it 3D': '3D बनाएं', 'Update the home': 'घर अपडेट करें', 'Building the home': 'घर बन रहा है',
    'The home could not be made. Check the walls and try again.': 'घर नहीं बना। दीवारें जांचकर फिर कोशिश करें।', 'The home could not be saved. This browser may be out of space.': 'घर सेव नहीं हुआ। शायद इस ब्राउज़र में जगह नहीं बची।', 'Leave this plan? What you changed here will be lost.': 'यह नक्शा छोड़ें? यहां किए बदलाव चले जाएंगे।',
    '1 area is narrower than 0.5 m and is left out.': '1 जगह 0.5 m से कम चौड़ी है, इसलिए छोड़ दी।', '{#} areas are narrower than 0.5 m and are left out.': '{} जगहें 0.5 m से कम चौड़ी हैं, इसलिए छोड़ दीं।', 'The home would be {#} long, and the most is 100 m. Check the length you measured.': 'घर {} लंबा हो जाएगा, ज़्यादा से ज़्यादा 100 m हो सकता है। नापी हुई लंबाई जांचें।', 'The home would be {#} m long, and the most is 100 m. Check the length you measured.': 'घर {} m लंबा हो जाएगा, ज़्यादा से ज़्यादा 100 m हो सकता है। नापी हुई लंबाई जांचें।', 'The home would be smaller than 1 m. Check the length you measured.': 'घर 1 m से छोटा हो जाएगा। नापी हुई लंबाई जांचें।',
    'This plan has {#} walls, and a home can have {#}. Delete the ones that are not needed.': 'इस नक्शे में {} दीवारें हैं, घर में {} तक हो सकती हैं। जो नहीं चाहिए, हटाएं।', 'This plan has {#} doors, windows and openings, and a home can have {#}. Delete the ones that are not needed.': 'इस नक्शे में {} दरवाज़े, खिड़कियां और रास्ते हैं, घर में {} तक हो सकते हैं। जो नहीं चाहिए, हटाएं।', 'This plan has {#} rooms, and a home can have {#}. Delete the ones that are not needed.': 'इस नक्शे में {} कमरे हैं, घर में {} तक हो सकते हैं। जो नहीं चाहिए, हटाएं।',
    'These rooms cannot be built and are left out: {=}. Go on?': 'ये कमरे नहीं बन सकते और छोड़ दिए जाएंगे: {}। आगे बढ़ें?', 'Nothing was built. Check the walls around the rooms that were left out.': 'कुछ नहीं बना। छूटे हुए कमरों की दीवारें जांचें।', 'There are no walls to build.': 'बनाने के लिए दीवारें नहीं हैं।', 'This plan cannot be built: {}.': 'यह नक्शा नहीं बन सकता: {}।', 'the plan is not complete': 'नक्शा अधूरा है', 'a wall is outside the building': 'एक दीवार घर के बाहर है', 'an opening is outside the building': 'एक रास्ता घर के बाहर है', 'two rooms have the same id': 'दो कमरों की पहचान एक है', '{=} has no clear size': '{} का साइज़ साफ़ नहीं है', '{=} has a wrong corner': '{} का एक कोना गलत है', 'the middle of {=} is in a wall': '{} का बीच दीवार में है'
  },

  home: {
    'Your homes': 'आपके घर', 'Homes are only on this device, also when you are signed in.': 'घर सिर्फ़ इसी डिवाइस पर रहते हैं, साइन इन करने पर भी।', '{#} room, open now': '{} कमरा, अभी खुला है', '{#} rooms, open now': '{} कमरे, अभी खुला है', '{#} rooms, {#} × {#}': '{} कमरे, {} × {}', '{#} room, {#} × {#}': '{} कमरा, {} × {}',
    'Cut walls': 'कटी दीवारें', 'Whole walls': 'पूरी दीवारें', 'Home': 'घर', 'Home name': 'घर का नाम', 'Show or hide the list': 'सूची दिखाएं या छिपाएं', 'The home in 3D. Open a room from the list, or press on it here.': 'घर 3D में। सूची से कमरा खोलें या यहां उस पर दबाएं।',
    'Total area': 'कुल एरिया', 'Seats': 'सीटें', 'Items': 'सामान', 'Total cost': 'कुल खर्च', '{#} × {#}, {#}': '{} × {}, {}', '{#} items, {#} seats, {#}': '{} सामान, {} सीटें, {}', '{#} item, {#} seats, {#}': '{} सामान, {} सीटें, {}', '{#} items, {#} seat, {#}': '{} सामान, {} सीट, {}', '{#} item, {#} seat, {#}': '{} सामान, {} सीट, {}',
    'Its size was changed. In the plan it is {#} × {#}.': 'इसका साइज़ बदला गया है। नक्शे में यह {} × {} है।', 'Its shape was changed. This picture shows the plan.': 'इसका आकार बदला गया है। यह तस्वीर नक्शे की है।', 'Open': 'खोलें', 'Open {=}': '{} खोलें', 'Correct the plan': 'नक्शा ठीक करें', 'Photo': 'फ़ोटो', 'Delete home': 'घर हटाएं', 'Back to {=}': '{} पर वापस',
    'See the data (JSON)': 'डेटा देखें (JSON)', 'Home data (JSON)': 'घर का डेटा (JSON)', 'The whole home and every room: size, area, items and seats.': 'पूरा घर और हर कमरा: साइज़, एरिया, सामान और सीटें।', 'Download': 'डाउनलोड', 'Copied': 'कॉपी हो गया', 'Press Ctrl+C to copy': 'कॉपी करने के लिए Ctrl+C दबाएं',
    'Nothing was changed. Delete a design or a home you do not need, then try again.': 'कुछ नहीं बदला। जो डिज़ाइन या घर नहीं चाहिए, उसे हटाकर फिर कोशिश करें।', 'The plan has no rooms.': 'नक्शे में कमरे नहीं हैं।', 'This home was deleted.': 'यह घर हटा दिया गया है।', 'Rooms no longer in the plan': 'जो कमरे अब नक्शे में नहीं हैं', 'Their designs are kept under “Your designs”: {=}.': 'उनके डिज़ाइन “आपके डिज़ाइन” में रखे हैं: {}।',
    'Could not open the home': 'घर नहीं खुला', 'It was deleted, or its data is damaged.': 'वह हटा दिया गया है या उसका डेटा खराब है।', 'Home closed': 'घर बंद हुआ', 'It was deleted in another tab.': 'वह दूसरे टैब में हटाया गया।', 'Delete “{=}” and the designs of its rooms? This cannot be undone.': '“{}” और उसके कमरों के डिज़ाइन हटाएं? यह वापस नहीं होगा।', 'Delete “{=}” and the designs of its rooms? They are also deleted from your account. This cannot be undone.': '“{}” और उसके कमरों के डिज़ाइन हटाएं? वे आपके अकाउंट से भी हटेंगे। यह वापस नहीं होगा।',
    'Design not on this device': 'डिज़ाइन इस डिवाइस पर नहीं है', 'Design deleted': 'डिज़ाइन हटा दिया गया', 'Design is damaged': 'डिज़ाइन खराब है', 'Make again': 'फिर से बनाएं', 'Make {=} again': '{} फिर से बनाएं', 'You can make this room again from the list of rooms.': 'कमरों की सूची से यह कमरा फिर बना सकते हैं।', 'It is in your account. Open it from “Your designs”.': 'यह आपके अकाउंट में है। “आपके डिज़ाइन” से खोलें।',
    'Home updated': 'घर अपडेट हुआ', 'No room had to change.': 'कोई कमरा बदलना नहीं पड़ा।', '1 room changed. The list of rooms says what.': '1 कमरा बदला। क्या बदला, कमरों की सूची में लिखा है।', '{#} rooms changed. The list of rooms says what.': '{} कमरे बदले। क्या बदला, कमरों की सूची में लिखा है।', 'New in the plan.': 'नक्शे में नया है।', 'Changed to fit the new plan.': 'नए नक्शे के हिसाब से बदला।', 'Some things were moved.': 'कुछ सामान खिसकाया।', 'Doors, windows or walls you had removed were not put back.': 'आपके हटाए दरवाज़े, खिड़कियां या दीवारें वापस नहीं लगाईं।', 'Some walls of the plan were left out: a room can hold 12 inner walls.': 'नक्शे की कुछ दीवारें छूट गईं: एक कमरे में 12 अंदरूनी दीवारें आ सकती हैं।',
    'Homes made from a plan are only on this device, not in your account. They are deleted too, and this cannot be undone.': 'नक्शे से बने घर सिर्फ़ इसी डिवाइस पर हैं, अकाउंट में नहीं। वे भी हट जाएंगे और यह वापस नहीं होगा।'
  },

  // The Hindi of a command must itself be understood; tests/language.js checks it
  ideas: {
    'Emerald curtains': 'गहरे हरे पर्दे', 'Ring chandeliers': 'रिंग झूमर', 'Dark wood floor': 'गहरी लकड़ी का फ़र्श', '300 guests, ₹30 lakh': '300 मेहमान, ₹30 लाख', 'No flowers': 'फूल नहीं',
    '4 more desks': '4 और डेस्क', 'Add a sofa': 'सोफ़ा जोड़ें', 'Green walls': 'हरी दीवारें', 'Make it 40 × 30 ft': '40 × 30 फ़ीट करें', 'Fit to ₹8 lakh': '₹8 लाख में फिट करें',
    'Blue sofa': 'नीला सोफ़ा', 'Add a bookshelf': 'बुकशेल्फ़ जोड़ें', 'Add a mandir': 'मंदिर जोड़ें', 'Remove the rug': 'कालीन हटाएं', 'Fit to ₹2.5 lakh': '₹2.5 लाख में फिट करें', 'Fit to ₹1.8 lakh': '₹1.8 लाख में फिट करें',
    'White wardrobe': 'सफ़ेद अलमारी', 'Add a study table': 'स्टडी टेबल जोड़ें', 'Make it 14 × 12 ft': '14 × 12 फ़ीट करें', 'Pink walls': 'गुलाबी दीवारें',
    'Black fridge': 'काला फ़्रिज', 'Add shelves': 'शेल्फ़ जोड़ें', 'Green walls': 'हरी दीवारें', 'Add a mirror': 'आईना जोड़ें', 'Add a plant': 'पौधा जोड़ें', 'plant add karo': 'पौधा जोड़ो', 'fridge black karo': 'फ्रिज काला करो', 'wall shelf add karo': 'वॉल शेल्फ़ जोड़ो', 'mirror add karo': 'आईना जोड़ो', 'budget 75000, fit to budget': 'बजट 75000, बजट में फिट करो', 'Fit to ₹75,000': '₹75,000 में फिट करें', 'Try “fridge black karo”': 'जैसे “फ्रिज काला करो”', 'Try “mirror add karo”': 'जैसे “आईना जोड़ो”',
    '2 more tables': '2 और टेबल', 'Bar stools': 'बार स्टूल', 'White walls': 'सफ़ेद दीवारें', 'Fit to ₹5 lakh': '₹5 लाख में फिट करें',
    'Make it 20 × 15 ft': '20 × 15 फ़ीट करें', 'Add a bed': 'बेड जोड़ें', 'Add a dining table': 'डाइनिंग टेबल जोड़ें', 'Add lights': 'लाइट जोड़ें',

    'emerald curtains': 'एमरल्ड पर्दे', 'change chandeliers to modern gold rings design': 'झूमर को मॉडर्न गोल्ड रिंग डिज़ाइन में बदलो', 'change floor to dark polished walnut wood': 'फ़र्श को गहरी अखरोट लकड़ी का करो',
    '300 guests, budget 30 lakh, fit to budget': '300 मेहमान, बजट 30 लाख, बजट में फिट करो', 'flowers hata do': 'फूल हटा दो', '4 desk add karo': '4 डेस्क जोड़ो', 'sofa add karo': 'सोफ़ा जोड़ो', 'walls green': 'दीवारें हरी',
    'room 40x30 feet': 'कमरा 40x30 फ़ीट', 'budget 8 lakh, fit to budget': 'बजट 8 लाख, बजट में फिट करो', 'sofa blue karo': 'सोफ़ा नीला करो', 'bookshelf add karo': 'बुकशेल्फ़ जोड़ो', 'mandir add karo': 'मंदिर जोड़ो',
    'rug hata do': 'कालीन हटा दो', 'budget 2.5 lakh, fit to budget': 'बजट 2.5 लाख, बजट में फिट करो', 'budget 1.8 lakh, fit to budget': 'बजट 1.8 लाख, बजट में फिट करो', 'wardrobe white karo': 'अलमारी सफ़ेद करो', 'study table add karo': 'स्टडी टेबल जोड़ो', 'room 14x12 feet': 'कमरा 14x12 फ़ीट',
    'walls pink': 'दीवारें गुलाबी', '2 cafe table add karo': '2 कैफ़े टेबल जोड़ो', '3 bar stool add karo': '3 बार स्टूल जोड़ो', 'walls white': 'दीवारें सफ़ेद', 'budget 5 lakh, fit to budget': 'बजट 5 लाख, बजट में फिट करो',
    'room 20x15 feet': 'कमरा 20x15 फ़ीट', 'bed add karo': 'बेड जोड़ो', 'dining table add karo': 'डाइनिंग टेबल जोड़ो', '2 light add karo': '2 लाइट जोड़ो',

    'Try “curtains ko green karo”': 'लिखकर देखें: “पर्दे हरे करो”', 'Try “4 desk add karo” or “10 log ka office”': 'लिखकर देखें: “4 डेस्क जोड़ो” या “10 लोग का ऑफ़िस”', 'Try “ek plant add karo” or “sofa blue karo”': 'लिखकर देखें: “एक पौधा जोड़ो” या “सोफ़ा नीला करो”',
    'Try “wardrobe white karo”': 'लिखकर देखें: “अलमारी सफ़ेद करो”', 'Try “2 round table add karo”': 'लिखकर देखें: “2 गोल टेबल जोड़ो”', 'Try “room 20x15 feet” or “sofa add karo”': 'लिखकर देखें: “कमरा 20x15 फ़ीट” या “सोफ़ा जोड़ो”'
  },

  promptBox: {
    'Describe a change': 'क्या बदलना है, लिखें', 'Speak': 'बोलें', 'Speak (your browser turns speech into text)': 'बोलें (ब्राउज़र आपकी आवाज़ को लिख देगा)', 'Apply (Enter)': 'लागू करें (Enter)', 'Apply change': 'बदलाव लागू करें',
    'Voice did not work': 'आवाज़ नहीं आई', 'Allow the microphone for this page, then try again.': 'इस पेज के लिए माइक की इजाज़त दें, फिर दोबारा कोशिश करें।', 'Nothing was heard. Try again.': 'कुछ सुनाई नहीं दिया। दोबारा कोशिश करें।',
    'Not understood: “{=}”; {}': 'समझ नहीं आया: “{}”; {}', '{}. Not understood: “{=}”; {}': '{}। समझ नहीं आया: “{}”; {}',
    'Room is {#}': 'कमरा अब {} है', 'Room is {#} ({})': 'कमरा अब {} है ({})', 'Stage is {#}': 'स्टेज अब {} है', 'Budget is {#}': 'बजट {} है',
    'Marigold and saffron colours': 'गेंदे और केसरिया रंग', '{#} chairs at each table': 'हर टेबल पर {} कुर्सियां', '{#} tables': '{} टेबल', '{#} chandeliers': '{} झूमर', '{} (the most that fit)': '{} (इससे ज़्यादा नहीं आएंगे)',
    'Added {#} {}': 'जोड़ा: {} {}', 'Removed {#} {}': 'हटाया: {} {}', 'There is no {} here': 'यहां {} नहीं है', 'There is no {} to colour': 'रंग बदलने के लिए {} नहीं है', '{} cannot change colour': '{} का रंग नहीं बदल सकता',
    '{#} guests at {#} tables': '{2} टेबल पर {1} मेहमान', '{#} of {#} guests can sit; the rest need standing room or a bigger hall': '{2} में से {1} मेहमान बैठ सकते हैं; बाकी के लिए खड़े होने की जगह या बड़ा हॉल चाहिए',
    '{#} desks': '{} डेस्क', '{#} desks fit in this size; make the room bigger for {#}': 'इस साइज़ में {1} डेस्क आते हैं; {2} के लिए कमरा बड़ा करें',
    '{#} is too low; the lowest possible is {#}': '{1} बहुत कम है; कम से कम {2} लगेंगे', 'Already within budget': 'पहले से बजट में है', '{#} change to reach {#}': '{2} में लाने के लिए {1} बदलाव', '{#} changes to reach {#}': '{2} में लाने के लिए {1} बदलाव',
    'Working on it': 'काम चल रहा है', 'Reading your request': 'आपकी बात पढ़ी जा रही है', 'Object': 'चीज़', 'Style': 'स्टाइल', 'Materials': 'मटीरियल', 'Shape': 'आकार'
  },

  // What the server's language model did
  modelAnswers: {
    'Spatial & style intent parsed: {}': 'समझ लिया: {}', 'TRELLIS AI: Generating 3D Neural Mesh for {}...': '{} का 3D मॉडल बन रहा है...', 'Loading & instancing 3D {} into scene...': '{} को कमरे में रखा जा रहा है...',
    '3D Model: Generated & Instanced {}': '3D मॉडल बनाकर लगाया: {}', 'The 3D model was not made': '3D मॉडल नहीं बना', 'TRELLIS notice: {}': 'मॉडल सर्वर: {}',
    'Harmonized Color Palette: {} ({#} Harmony Synergy)': 'कलर थीम: {} ({} मेल)', 'AI Color Templates Panel opened with 6 curated aesthetic palettes': '6 कलर थीम खोल दी हैं',
    'Harmonized: Dark Marble Floor & Midnight Velvet Drapes': 'काला मार्बल फ़र्श और गहरे नीले पर्दे लगाए', 'Royal Sapphire Blue': 'रॉयल नीला', 'Chair Cushion': 'कुर्सी की गद्दी', 'Chair Frame': 'कुर्सी का फ़्रेम', 'Chair Style': 'कुर्सी का स्टाइल', 'Jhumer': 'झूमर', 'Walkway': 'रास्ता', 'Room Material': 'कमरे का मटीरियल', 'Stage & Curtains': 'स्टेज और पर्दे',
    'Stage position updated [{=}]': 'स्टेज की जगह बदली [{}]', 'Platform Shape': 'स्टेज का आकार', 'Curtain Drop': 'पर्दे की लंबाई', 'Stage Flowers': 'स्टेज के फूल', 'Flower Color': 'फूलों का रंग', 'Tables radius': 'टेबल का रेडियस', 'Table layout': 'टेबल लगाने का तरीका', 'Table Shape': 'टेबल का आकार', 'Added Buffet Table': 'बुफ़े टेबल जोड़ा',
    'Placed {#} tables (Collision Guard: Clean)': '{} टेबल लगाए', 'Placed {#} tables (Stage & Table Clearance Active)': '{} टेबल जगह छोड़कर लगाए', 'Protected': 'लॉक किया', 'Stage Width': 'स्टेज की चौड़ाई', 'Stage Depth': 'स्टेज की गहराई',
    'round': 'गोल', 'square': 'चौकोर', 'rectangular': 'लंबा', 'curved front': 'आगे से गोल', 'tiered oval': 'सीढ़ीदार अंडाकार', 'chair': 'कुर्सी', 'wood frame': 'लकड़ी का फ़्रेम'
  },

  addPanel: {
    'Add to the room': 'कमरे में जोड़ें', 'All items': 'सारा सामान', 'In this room (': 'इस कमरे में (', 'Search: sofa, almirah, pankha': 'खोजें: सोफ़ा, अलमारी, पंखा', 'Search items': 'सामान खोजें', 'Add {}': '{} जोड़ें',
    'No item with that name. Try “chair”, “light” or “almirah”.': 'इस नाम का सामान नहीं मिला। “कुर्सी”, “लाइट” या “अलमारी” लिखकर देखें।', 'Add your own 3D file': 'अपनी 3D फ़ाइल जोड़ें', '.glb up to 40 MB, or drop it here. It stays on this device.': '40 MB तक की .glb फ़ाइल, या यहां खींचकर छोड़ें। यह इसी डिवाइस पर रहती है।',
    'Hall parts': 'हॉल के हिस्से', 'Stage sofa': 'स्टेज का सोफ़ा', 'Stage curtains': 'स्टेज के पर्दे', 'Aisle runner': 'रास्ते का कारपेट', 'Buffet': 'बुफ़े',
    'Nothing added yet. The stage, tables and lights are part of the hall.': 'अभी कुछ नहीं जोड़ा। स्टेज, टेबल और लाइट हॉल का हिस्सा हैं।', 'Nothing here yet. Add something from the list.': 'अभी यहां कुछ नहीं है। लिस्ट से कुछ जोड़ें।',
    'Your file': 'आपकी फ़ाइल', '3D file': '3D फ़ाइल', 'My files': 'मेरी फ़ाइलें', 'Remove {}': '{} हटाएं',
    'Room is full': 'कमरा भर गया', 'A design can hold 300 added items.': 'एक डिज़ाइन में 300 तक सामान जोड़ सकते हैं।', 'No free space': 'जगह खाली नहीं है', '{} was added but overlaps {}.': '{} जोड़ दिया, पर यह {} से टकरा रहा है।',
    'File too big': 'फ़ाइल बहुत बड़ी है', 'Use a .glb under 40 MB.': '40 MB से छोटी .glb फ़ाइल चुनें।', 'Could not read that file': 'फ़ाइल पढ़ी नहीं गई', 'It does not look like a valid .glb model.': 'यह सही .glb मॉडल नहीं लगता।',
    'File not saved': 'फ़ाइल सेव नहीं हुई', 'It works now, but will be gone after a reload.': 'अभी चल रही है, पर पेज दोबारा खोलने पर नहीं रहेगी।'
  },

  itemGroups: { 'Inner walls': 'अंदर की दीवारें', 'Tables': 'टेबल', 'Storage': 'स्टोरेज', 'Beds': 'बेड', 'Lights': 'लाइट', 'Doors and windows': 'दरवाज़े और खिड़कियां', 'Stage and sound': 'स्टेज और साउंड', 'Event decor': 'इवेंट सजावट', 'Food counters': 'खाने के काउंटर' },

  itemNames: {
    'Sofa, 3 seats': 'सोफ़ा, 3 सीट', 'Sofa, 2 seats': 'सोफ़ा, 2 सीट', 'Sofa': 'सोफ़ा', 'Armchair': 'आर्मचेयर', 'Dining chair': 'डाइनिंग कुर्सी', 'Crossback chair': 'क्रॉसबैक कुर्सी', 'Chiavari chair': 'शियावरी कुर्सी', 'Office chair': 'ऑफ़िस कुर्सी', 'Pouf': 'मूढ़ा', 'Bar stool': 'बार स्टूल', 'Wooden bench': 'लकड़ी की बेंच', 'Royal sofa': 'रॉयल सोफ़ा',
    'Coffee table': 'सेंटर टेबल', 'Side table': 'साइड टेबल', 'Dining table, 6 seats': 'डाइनिंग टेबल, 6 सीट', 'Dining table': 'डाइनिंग टेबल', 'Cafe table': 'कैफ़े टेबल', 'Study table': 'स्टडी टेबल', 'Office desk with screens': 'स्क्रीन वाला ऑफ़िस डेस्क', 'Round meeting table': 'गोल मीटिंग टेबल', 'Conference table': 'कॉन्फ़्रेंस टेबल', 'Banquet table with 8 chairs': 'बैंक्वेट टेबल, 8 कुर्सियों के साथ', 'Buffet counter': 'बुफ़े काउंटर',
    'Toilet': 'टॉयलेट', 'Wash basin': 'वॉश बेसिन', 'Shower': 'शावर',
    'TV unit with TV': 'टीवी यूनिट, टीवी के साथ', 'Bookshelf': 'बुकशेल्फ़', 'Wardrobe': 'अलमारी', 'Sideboard': 'साइडबोर्ड', 'Bedside table': 'बेडसाइड टेबल', 'Dressing table with mirror': 'शीशे वाली ड्रेसिंग टेबल', 'Filing cabinet': 'फ़ाइल कैबिनेट', 'Kitchen counter': 'किचन काउंटर', 'Fridge': 'फ्रिज', 'Mandir': 'मंदिर',
    'Double bed': 'डबल बेड', 'Single bed': 'सिंगल बेड', 'Floor lamp': 'फ़्लोर लैंप', 'Ceiling fan': 'सीलिंग पंखा', 'Ring pendant light': 'रिंग लटकन लाइट', 'Bar pendant light': 'लंबी लटकन लाइट', 'Crystal chandelier': 'क्रिस्टल झूमर',
    'Rug': 'कालीन', 'Fig plant': 'फ़िग का पौधा', 'Monstera plant': 'मॉन्स्टेरा पौधा', 'Snake plant': 'स्नेक प्लांट', 'Slate fountain': 'पत्थर का फव्वारा', 'Painting': 'पेंटिंग', 'Round mirror': 'गोल शीशा', 'Wall shelves': 'दीवार की शेल्फ़', 'Flower arch': 'फूलों का आर्च',
    'Door': 'दरवाज़ा', 'Window with curtains': 'पर्दे वाली खिड़की', 'Large glass window': 'बड़ी कांच की खिड़की', 'Split AC': 'स्प्लिट एसी', 'Wall TV, 65 inch': 'दीवार वाला टीवी, 65 इंच', 'Whiteboard': 'व्हाइटबोर्ड', 'Glass partition': 'कांच का पार्टीशन', 'Reception desk': 'रिसेप्शन डेस्क', 'Tower AC': 'टावर एसी',
    'L shape sofa': 'एल शेप सोफ़ा', 'Sofa with lounger': 'लाउंजर वाला सोफ़ा', 'L shape sofa, left': 'एल शेप सोफ़ा, बाएं', 'L shape sofa, right': 'एल शेप सोफ़ा, दाएं', 'Sofa with lounger, left': 'लाउंजर वाला सोफ़ा, बाएं', 'Sofa with lounger, right': 'लाउंजर वाला सोफ़ा, दाएं', 'U shape sofa': 'यू शेप सोफ़ा', 'Chesterfield sofa': 'चेस्टरफ़ील्ड सोफ़ा',
    'Chaise longue': 'दीवान सोफ़ा', 'Recliner': 'रिक्लाइनर', 'Recliner, leaned back': 'रिक्लाइनर, पीछे झुका', 'Sofa bed': 'सोफ़ा कम बेड', 'Sofa bed, opened': 'सोफ़ा कम बेड, खुला', 'Modular sofa': 'मॉड्यूलर सोफ़ा',
    'Curved sofa': 'गोलाई वाला सोफ़ा', 'Wooden sofa': 'लकड़ी का सोफ़ा', 'Floor seating with bolsters': 'गाव तकिए वाली बैठक', 'Wedding sofa, winged': 'शादी का सोफ़ा, पंखों वाला', 'Wedding sofa, shell back': 'शादी का सोफ़ा, सीप जैसा', 'Wedding sofa, carved': 'शादी का सोफ़ा, नक्काशी वाला',
    'High back dining chair': 'ऊंची पीठ वाली डाइनिंग कुर्सी', 'Wooden dining chair': 'लकड़ी की डाइनिंग कुर्सी', 'Cane chair': 'बेंत की कुर्सी', 'Banquet chair': 'बैंक्वेट कुर्सी', 'Folding chair': 'फ़ोल्डिंग कुर्सी', 'Louis ghost chair': 'लुई पारदर्शी कुर्सी',
    'Louis chair': 'लुई कुर्सी', 'Throne chair': 'सिंहासन कुर्सी', 'Throne chairs, pair': 'सिंहासन कुर्सी, जोड़ी', 'Wing chair': 'विंग कुर्सी', 'Tub chair': 'टब कुर्सी', 'Lounge chair with footstool': 'पैर-स्टूल वाली आराम कुर्सी',
    'Rocking chair': 'झूलने वाली कुर्सी', 'Bean bag': 'बीन बैग', 'Wooden swing (jhoola)': 'लकड़ी का झूला', 'Hanging basket chair': 'लटकती झूला कुर्सी', 'Bar stool, wooden': 'बार स्टूल, लकड़ी का', 'Bar stool, velvet': 'बार स्टूल, मखमली',
    'Bar stool, steel': 'बार स्टूल, स्टील का', 'Wooden panel bed': 'लकड़ी के पैनल वाला बेड', 'Tufted bed': 'बटन वाला गद्देदार बेड', 'Four poster bed': 'चार खंभों वाला बेड', 'Platform bed': 'प्लेटफ़ॉर्म बेड', 'Storage bed': 'स्टोरेज वाला बेड',
    'Bunk bed': 'बंक बेड', 'Round bed': 'गोल बेड', 'Low wooden bed': 'नीचा लकड़ी का बेड', 'Daybed': 'डे बेड', 'Diwan': 'दीवान', 'Round dining table': 'गोल डाइनिंग टेबल',
    'Oval dining table': 'अंडाकार डाइनिंग टेबल', 'Square dining table': 'चौकोर डाइनिंग टेबल', 'Extending dining table': 'बढ़ने वाली डाइनिंग टेबल', 'Glass dining table': 'कांच की डाइनिंग टेबल', 'Marble dining table': 'मार्बल की डाइनिंग टेबल', 'Round nesting tables': 'गोल टेबल का सेट',
    'Glass coffee table': 'कांच की सेंटर टेबल', 'Marble coffee table': 'मार्बल की सेंटर टेबल', 'Coffee table with drawers': 'दराज वाली सेंटर टेबल', 'Console table': 'कंसोल टेबल', 'Study table with drawers': 'दराज वाली स्टडी टेबल', 'L shaped desk': 'एल शेप डेस्क',
    'High cocktail table': 'ऊंची कॉकटेल टेबल', 'Round banquet table': 'गोल बैंक्वेट टेबल', 'Long banquet table': 'लंबी बैंक्वेट टेबल', 'Casement window': 'पल्ले वाली खिड़की', 'Arched window': 'मेहराब वाली खिड़की', 'French window': 'फ़्रेंच खिड़की',
    'Bay window with seat': 'बैठने वाली बे खिड़की', 'Louvred window': 'झिलमिली वाली खिड़की', 'Sliding window': 'स्लाइडिंग खिड़की', 'Flat door': 'सादा दरवाज़ा', 'Double door': 'दो पल्लों वाला दरवाज़ा', 'Glass door': 'कांच का दरवाज़ा',
    'Sliding door': 'स्लाइडिंग दरवाज़ा', 'Carved Indian door': 'नक्काशीदार भारतीय दरवाज़ा', 'Wall TV': 'दीवार वाला टीवी', 'TV on a floor stand': 'स्टैंड पर टीवी', 'Stage with steps': 'सीढ़ियों वाला स्टेज', 'Two level stage': 'दो लेवल का स्टेज',
    'Round stage': 'गोल स्टेज', 'Ramp walk': 'रैंप वॉक', 'Dance floor': 'डांस फ़्लोर', 'LED wall': 'एलईडी वॉल', 'Truss with lights': 'लाइट वाला ट्रस', 'Moving head light': 'मूविंग हेड लाइट',
    'Speaker on a stand': 'स्टैंड पर स्पीकर', 'Speaker stack with bass': 'बेस वाले स्पीकर', 'DJ console': 'डीजे कंसोल', 'Speaker podium': 'भाषण का पोडियम', 'Wooden pillar mandap': 'लकड़ी के खंभों वाला मंडप', 'Flower mandap': 'फूलों का मंडप',
    'Royal dome mandap': 'शाही गुंबद वाला मंडप', 'Modern frame mandap': 'मॉडर्न फ़्रेम मंडप', 'Cloth backdrop': 'कपड़े का बैकड्रॉप', 'Flower wall': 'फूलों की दीवार', 'Balloon arch': 'गुब्बारों का आर्च', 'Arched panels': 'मेहराब वाले पैनल',
    'Marigold curtain': 'गेंदे का पर्दा', 'Flower entrance gate': 'फूलों का एंट्री गेट', 'Palace entrance gate': 'महल जैसा एंट्री गेट', 'Photo booth': 'फ़ोटो बूथ', 'Welcome board': 'स्वागत बोर्ड', 'Tall flower centrepiece': 'फूलों का ऊंचा सेंटरपीस',
    'Candle centrepiece': 'कैंडल सेंटरपीस', 'Aisle pillar with flowers': 'रास्ते का फूलों वाला खंभा', 'Metal flower stand': 'फूलों का मेटल स्टैंड', 'Urli with flowers': 'फूलों वाली उरली', 'Brass ceremony lamp': 'पीतल का दीपक', 'Floor lanterns, set of 3': 'फ़र्श की लालटेन, 3 का सेट',
    'Cake table': 'केक टेबल', 'Red carpet': 'लाल कारपेट', 'Rope stand': 'रस्सी वाला स्टैंड', 'Bar counter with shelf': 'शेल्फ़ वाला बार काउंटर', 'Buffet stall with roof': 'छत वाला बुफ़े स्टॉल', 'Chaat counter': 'चाट काउंटर'
  },

  itemBar: {
    'Selected item': 'चुना हुआ सामान', 'Turn left (Shift+R)': 'बाएं घुमाएं (Shift+R)', 'Turn left': 'बाएं घुमाएं', 'Turn right (R)': 'दाएं घुमाएं (R)', 'Turn right': 'दाएं घुमाएं', 'Copy (Ctrl+D)': 'कॉपी (Ctrl+D)', 'Lock in place; the budget will not touch it': 'यहीं लॉक करें; बजट इसे नहीं बदलेगा', 'Delete (Del)': 'हटाएं (Del)', 'Any colour': 'कोई भी रंग',
    'Overlaps {}': '{} से टकरा रहा है', 'Locked in place': 'यहीं लॉक है', 'Drag to slide along the walls': 'दीवार पर खिसकाने के लिए खींचें', 'Against the wall': 'दीवार से लगा है', '{#} from the nearest wall': 'सबसे पास की दीवार से {}',
    'the stage': 'स्टेज', 'the aisle': 'रास्ते', 'a dining table': 'डाइनिंग टेबल', 'the buffet': 'बुफ़े'
  },

  roomPanel: {
    'Feet': 'फ़ीट', 'Metres': 'मीटर', 'Width': 'चौड़ाई', 'Length': 'लंबाई', 'Height': 'ऊंचाई', 'Floor': 'फ़र्श', 'Count the floor in the price': 'खर्च में फ़र्श भी जोड़ें', 'New room or another design': 'नया कमरा या दूसरा डिज़ाइन', 'Start this room over': 'यह कमरा फिर से शुरू करें', 'Back to the starting design': 'शुरू वाला डिज़ाइन वापस आ गया', 'Any wall colour': 'दीवार का कोई भी रंग',
    'White marble': 'सफ़ेद मार्बल', 'Black marble': 'काला मार्बल', 'Walnut wood': 'अखरोट की लकड़ी', 'Floral carpet': 'फूलदार कारपेट', 'Red carpet': 'लाल कारपेट', 'Grey carpet': 'ग्रे कारपेट',
    'Size adjusted': 'साइज़ ठीक किया', 'the width is kept between {#} and {#}': 'चौड़ाई {} से {} के बीच रहती है', 'the length is kept between {#} and {#}': 'लंबाई {} से {} के बीच रहती है', 'the height is kept between {#} and {#}': 'ऊंचाई {} से {} के बीच रहती है', 'the hall now fits {#} tables, not {#}': 'हॉल में अब {2} की जगह {1} टेबल आते हैं'
  },

  colours: {
    'White': 'सफ़ेद', 'Ivory': 'आइवरी', 'Sage': 'हल्का हरा', 'Sky': 'आसमानी', 'Blush': 'हल्का गुलाबी', 'Clay': 'मिट्टी जैसा', 'Peacock': 'मोरपंखी', 'Charcoal': 'गहरा ग्रे', 'Crimson': 'गहरा लाल', 'Emerald': 'गहरा हरा', 'Navy': 'नेवी नीला', 'Royal blue': 'रॉयल नीला', 'Gold': 'सुनहरा', 'Purple': 'जामुनी', 'Black': 'काला', 'Silver': 'सिल्वर',
    'Pink': 'गुलाबी', 'Rose': 'गहरा गुलाबी', 'Red': 'लाल', 'Green': 'हरा', 'Blue': 'नीला', 'Yellow': 'पीला', 'Cream': 'क्रीम', 'Beige': 'बेज', 'Grey': 'ग्रे', 'Teal': 'टील', 'Saffron': 'केसरिया', 'Brown': 'भूरा', 'Dark brown': 'गहरा भूरा', 'Light brown': 'हल्का भूरा', 'Tan': 'टैन', 'Terracotta': 'टेराकोटा', 'Olive': 'ऑलिव'
  },

  decorPanel: {
    'Furniture and materials': 'फ़र्नीचर और मटीरियल', 'Chairs': 'कुर्सियां', 'Chiavari': 'शियावरी', 'Velvet armchair': 'मखमली आर्मचेयर', 'Crossback': 'क्रॉसबैक', 'Modern': 'मॉडर्न', 'Cushion colour': 'गद्दी का रंग',
    'Chandelier (jhumer)': 'झूमर', 'Cascading crystal': 'झरने जैसा क्रिस्टल', 'Candle arms': 'कैंडल वाला', 'Gold rings': 'सुनहरी रिंग', 'Sputnik': 'स्पुतनिक', 'Lanterns': 'लालटेन', 'velvet armchair': 'मखमली आर्मचेयर', 'modern dining': 'मॉडर्न डाइनिंग'
  },

  suggestions: {
    'Crimson and gold': 'गहरा लाल और सुनहरा', 'Sapphire and silver': 'नीलम और सिल्वर', 'Emerald and champagne': 'गहरा हरा और शैंपेन', 'Blush and pearl': 'हल्का गुलाबी और मोती', 'Black and gold': 'काला और सुनहरा',
    '{#} Aesthetic Harmony': 'रंगों का मेल {}', 'Crimson velvet drapery with imperial gold leaf frames and ivory silk tables': 'गहरे लाल मखमली पर्दे, सुनहरे फ़्रेम और आइवरी सिल्क टेबल', 'Regal sapphire blue curtains with chrome silver chiavari chairs and crisp linen': 'रॉयल नीले पर्दे, सिल्वर शियावरी कुर्सियां और साफ़ लिनन',
    'Lush forest emerald velvet curtains with champagne gold tables and warm amber pinspots': 'गहरे हरे मखमली पर्दे, शैंपेन गोल्ड टेबल और गर्म रोशनी', 'Romantic dusty rose velvet with pearl ivory table runners and soft glow': 'हल्का गुलाबी मखमल, मोती जैसे टेबल रनर और नरम रोशनी', 'Midnight black velvet tablecloths with polished gold chairs and dark marble flooring': 'काले मखमली मेज़पोश, सुनहरी कुर्सियां और काला मार्बल फ़र्श',
    'Changed: {} ({})': 'बदला: {} ({})'
  },

  themes: {
    'Colours in the hall now match': 'हॉल के रंगों का मेल अभी', '✓ Active': '✓ चालू', '✓ Applied': '✓ लग गई', 'Use theme': 'थीम लगाएं', '{#} match': '{} मेल', 'Theme applied: {} ({#} Harmony)': 'थीम लगाई: {} ({} मेल)',
    'Optimal Aesthetic Harmony': 'बहुत अच्छा मेल', 'Moderate Contrast Synergy': 'ठीक-ठाक मेल', 'Theme aligns with "{}". Colors are professionally coordinated.': 'रंग “{}” थीम से मिलते हैं और साथ में अच्छे लगते हैं।', 'Some fabrics or chair cushions have contrasting tones. Consider applying a unified AI Color Template.': 'कुछ कपड़े या गद्दियां अलग रंग की हैं। नीचे से कोई एक थीम लगाकर देखें।',
    'Luxury ($$$)': 'लग्ज़री ($$$)', 'Balanced ($$)': 'बीच का ($$)', 'Economy ($)': 'किफ़ायती ($)', 'Accent': 'खास रंग', 'Metal': 'मेटल', 'Base': 'मुख्य रंग', 'Light': 'लाइट', '{}: {} ({=})': '{}: {} ({})',
    'Royal Crimson & Imperial Gold': 'रॉयल लाल और सुनहरा', 'Traditional Grand Wedding & Vedic Sangeet': 'पारंपरिक शादी और संगीत', 'Opulent regal ambiance with deep crimson velvet and imperial gold leaf highlights.': 'गहरे लाल मखमल और सुनहरी चमक के साथ शाही माहौल।',
    'Royal Sapphire & Chrome Silver': 'रॉयल नीला और सिल्वर', 'Contemporary Aristocratic Gala & Reception': 'मॉडर्न पार्टी और रिसेप्शन', 'Cool majestic nobility with royal sapphire blue drapery and mirror chrome silver chairs.': 'रॉयल नीले पर्दे और चमकदार सिल्वर कुर्सियां।',
    'Imperial Emerald & Champagne': 'गहरा हरा और शैंपेन', 'Palatial Heritage & Botanical Luxury': 'महल जैसा, हरियाली के साथ', 'Lush botanical prestige with forest emerald velvet and brushed champagne gold frames.': 'गहरा हरा मखमल और शैंपेन गोल्ड फ़्रेम।',
    'Blush Rose Quartz & Pearl': 'हल्का गुलाबी और मोती', 'Romantic Evening & Intimate Cocktail': 'रोमांटिक शाम और छोटी कॉकटेल पार्टी', 'Soft ethereal romance with dusty blush rose drapes, warm champagne and ivory pearls.': 'हल्के गुलाबी पर्दे, शैंपेन और मोती जैसा सफ़ेद।',
    'Midnight Onyx & Polished Gold': 'काला और चमकदार सुनहरा', 'Modern High-Society Black-Tie Gala': 'मॉडर्न हाई-क्लास पार्टी', 'Architectural contrast with matte obsidian onyx finishes and gleaming gold leaf.': 'मैट काले के साथ चमकता सुनहरा।',
    'Vedic Saffron & Royal Amber': 'केसरिया और रॉयल एम्बर', 'Traditional Mehendi, Haldi & Mandap Rituals': 'मेहंदी, हल्दी और मंडप की रस्में', 'Festive auspicious warmth with marigold garlands, saffron silks, and amber illumination.': 'गेंदे की मालाएं, केसरिया सिल्क और सुनहरी रोशनी।',
    'Crimson Velvet': 'गहरा लाल मखमल', 'Imperial Gold': 'शाही सुनहरा', 'Ivory Silk': 'आइवरी सिल्क', 'Warm Amber': 'गर्म एम्बर', 'Sapphire Blue': 'नीलम नीला', 'Chrome Silver': 'क्रोम सिल्वर', 'Crisp Snow': 'बर्फ़ जैसा सफ़ेद', 'Crystal White': 'क्रिस्टल सफ़ेद', 'Forest Emerald': 'जंगल हरा', 'Champagne Gold': 'शैंपेन गोल्ड', 'Champagne Silk': 'शैंपेन सिल्क', 'Golden Glow': 'सुनहरी चमक',
    'Blush Rose': 'हल्का गुलाबी', 'Rose Gold': 'रोज़ गोल्ड', 'Pearl Ivory': 'मोती जैसा आइवरी', 'Soft Glow': 'नरम रोशनी', 'Obsidian Onyx': 'गहरा काला', 'Deep Charcoal': 'गहरा ग्रे', 'Tungsten Pin': 'पीली रोशनी', 'Vedic Saffron': 'केसरिया', 'Warm Brass': 'पीतल', 'Raw Silk': 'कच्चा सिल्क', 'Golden Diya': 'दीये जैसा सुनहरा'
  },

  budget: {
    'Budget': 'बजट', 'Plan': 'प्लान', 'Sizes': 'साइज़', 'Quote': 'कोटेशन', 'Price list': 'रेट लिस्ट', 'My rates': 'मेरे रेट', 'of target used': 'बजट इस्तेमाल हुआ', 'Your budget': 'आपका बजट', 'Set your limit': 'अपना बजट डालें', 'Do not change': 'इन्हें न बदलें', 'Flowers': 'फूल',
    'Fit the design to your budget': 'डिज़ाइन को बजट में लाएं', 'You see each plan and its changes first. Nothing changes until you apply one.': 'पहले हर प्लान और उसके बदलाव दिखेंगे। जब तक आप लागू न करें, कुछ नहीं बदलेगा।', 'Show plans for this budget': 'इस बजट के प्लान दिखाएं', 'Where the money goes': 'पैसा कहां लग रहा है', 'Chandeliers': 'झूमर',
    'Fewest changes': 'सबसे कम बदलाव', 'Lowest cost': 'सबसे कम खर्च', 'Best look': 'सबसे अच्छा लुक', 'No change needed. The design already fits.': 'बदलाव की ज़रूरत नहीं। डिज़ाइन पहले से बजट में है।', 'Saves {#}': '{} की बचत', 'Adds {#}': '{} ज़्यादा', 'still over budget': 'फिर भी बजट से ज़्यादा',
    'This design cannot go below {#}, so {#} is {#} short.': 'यह डिज़ाइन {1} से कम में नहीं बन सकता, इसलिए {2} में {3} कम पड़ते हैं।', 'Use {#} tables ({#} seats)': '{} टेबल रखें ({} सीटें)', 'Plan applied': 'प्लान लागू हो गया', 'The design now costs {#}. Undo brings the old one back.': 'डिज़ाइन का खर्च अब {} है। “वापस लें” से पुराना लौट आएगा।',
    'Use {}': '{} लगाएं', 'velvet armchairs': 'मखमली आर्मचेयर', 'crossback chairs': 'क्रॉसबैक कुर्सियां', 'chiavari chairs': 'शियावरी कुर्सियां', 'modern chairs': 'मॉडर्न कुर्सियां', 'Use a plain wood chair frame, not gold': 'सुनहरे की जगह सादा लकड़ी का फ़्रेम लगाएं',
    'Tablecloth fabric: {}, same colour': 'मेज़पोश का कपड़ा: {}, रंग वही', 'Make the stage {#}': 'स्टेज {} का करें', 'Stage sofa set of {#}': 'स्टेज पर {} सोफ़े का सेट', 'No flower arch': 'फूलों का आर्च नहीं', 'No aisle runner': 'रास्ते पर कारपेट नहीं', 'Aisle: {}, {#} wide': 'रास्ता: {}, {} चौड़ा',
    '{#} {} chandelier': '{} {} झूमर', '{#} {} chandeliers': '{} {} झूमर', '{} becomes {} (saves {#})': '{} की जगह {} ({} की बचत)', 'Leave out {} (saves {#})': '{} हटा दें ({} की बचत)',
    'floral canopy': 'फूलों की छतरी', 'monumental circle': 'बड़ा गोल आर्च', 'double corinthian arch': 'खंभों वाला आर्च', 'cascading': 'झरने जैसा', 'modern rings': 'मॉडर्न रिंग', 'classic crystal': 'क्लासिक क्रिस्टल', 'lantern': 'लालटेन', 'wood runner': 'लकड़ी का रास्ता', 'black marble gold inlay': 'काला मार्बल, सुनहरी पट्टी',
    'Chairs per table': 'हर टेबल पर कुर्सियां', 'Table size': 'टेबल का साइज़', 'Curtain height': 'पर्दे की ऊंचाई', 'Aisle width': 'रास्ते की चौड़ाई', '{#} Chairs': '{} कुर्सियां', '{#} Jhumer': '{} झूमर', '{#} ({#} dia)': '{} (गोलाई {})', '{#} drop': '{} लंबे', '{#} / table': '{} / टेबल', '{#} / chair': '{} / कुर्सी', '{#} / unit': '{} / पीस', '{#} stage': '{} स्टेज', '{#} drapes': '{} पर्दे', '{#} runner': '{} कारपेट'
  },

  advice: {
    '₹{#} lakh': '₹{} लाख', '₹{#} crore': '₹{} करोड़', 'That is {}': 'यानी {}', 'Tell us what you want': 'बताएं, आपको क्या चाहिए', 'Suggestions for you': 'आपके लिए सुझाव', 'Suggestions': 'सुझाव',
    'What is this room for?': 'यह कमरा किस काम के लिए है?', 'What matters most to you?': 'आपके लिए सबसे ज़रूरी क्या है?', 'Choose one or more. More money goes there.': 'एक या ज़्यादा चुनें। ज़्यादा पैसा वहीं लगेगा।', 'Which style do you like?': 'आपको कौन सा स्टाइल पसंद है?', 'Any': 'कोई भी', 'Yes': 'हां', 'No, only change what is here': 'नहीं, जो है वही बदलें',
    'How many guests?': 'कितने मेहमान?', 'How many people should have a seat?': 'कितने लोगों के बैठने की जगह चाहिए?', 'How many people?': 'कितने लोग?', 'Now: {#} seat': 'अभी: {} सीट', 'Now: {#} seats': 'अभी: {} सीटें', 'How much of the budget may we use?': 'बजट में से कितना खर्च करें?', 'May we suggest new things?': 'क्या नई चीज़ें भी सुझाएं?',
    'More choices': 'और विकल्प', 'Comfort': 'आराम', 'TV': 'टीवी', 'Storage': 'सामान रखने की जगह', 'Lights and decoration': 'लाइट और सजावट', 'Floor, doors, windows': 'फ़र्श, दरवाज़े, खिड़कियां', 'Tables and chairs': 'टेबल और कुर्सियां', 'Flowers and decoration': 'फूल और सजावट', 'Lights and sound': 'लाइट और साउंड', 'Entrance and aisle': 'गेट और रास्ता',
    'Modern': 'मॉडर्न', 'Classic': 'क्लासिक', 'Royal': 'शाही', 'Simple': 'सादा', 'Use all of it': 'पूरा बजट', 'Keep {#} aside': '{} बचाकर रखें', 'Event': 'इवेंट',
    'A small step': 'थोड़ा सा बदलाव', 'Our suggestion': 'हमारा सुझाव', 'Use the full budget': 'पूरा बजट इस्तेमाल', 'Fits your budget': 'आपके बजट में', 'Spend less': 'कम खर्च', 'Lowest possible': 'कम से कम', 'Best value': 'सबसे अच्छा सौदा',
    'New in the room': 'कमरे में नया', 'Better than now': 'अभी से बेहतर', 'Cheaper than now': 'अभी से सस्ता', 'Left out': 'हटाया गया', 'In a better place': 'बेहतर जगह पर', 'Move the {}': '{} की जगह बदलें', 'So the door opens fully': 'ताकि दरवाज़ा पूरा खुले', 'So there is room to open and use the {}': 'ताकि {} खोलने और इस्तेमाल करने की जगह रहे', 'Little space': 'जगह कम है', '{} was added, but now there is not enough room to open or use the {}.': '{} जोड़ दिया, पर अब {} खोलने या इस्तेमाल करने की पूरी जगह नहीं है।', 'Show less': 'कम दिखाएं', 'Show all {#} changes': 'सभी {} बदलाव दिखाएं', 'See before and after': 'पहले और बाद में देखें', 'Use this design': 'यह डिज़ाइन लगाएं',
    'Nothing changes until you press “Use this design”. You can undo it.': 'जब तक आप “यह डिज़ाइन लगाएं” न दबाएं, कुछ नहीं बदलेगा। बाद में वापस भी ले सकते हैं।',
    '{} more than now': 'अभी से {} ज़्यादा', '{} less than now': 'अभी से {} कम', '{} of your budget stays with you': 'आपके बजट के {} बच जाएंगे', '{} stays with you.': '{} आपके पास बचेंगे।',
    '{} is not enough for this design. The lowest we can reach is {}.': 'इस डिज़ाइन के लिए {} कम हैं। कम से कम {} लगेंगे।', 'Your design costs {}. That is {} more than you want to spend. This is how it can fit:': 'आपके डिज़ाइन का खर्च {} है। यह आपके बजट से {} ज़्यादा है। ऐसे बजट में आ सकता है:',
    'Your design costs {}. You can spend {} more. This is what it can buy:': 'आपके डिज़ाइन का खर्च {} है। आप {} और खर्च कर सकते हैं। इतने में यह आ सकता है:', 'This room already has the best we can suggest. {} stays with you.': 'इस कमरे में पहले से सबसे अच्छी चीज़ें हैं। {} आपके पास बचेंगे।', 'Your design already makes good use of your budget.': 'आपका डिज़ाइन बजट का अच्छा इस्तेमाल कर रहा है।',
    'The best version of this room costs {}. {} stays with you. A bigger room could use more.': 'इस कमरे का सबसे अच्छा रूप {} का है। {} आपके पास बचेंगे। बड़े कमरे में और लग सकता है।', 'You asked for {#} seats. We could reach {#}: there is no free space or no money for more.': 'आपने {} सीटें मांगी थीं। {} तक हो पाईं: और के लिए जगह या पैसा नहीं है।',
    'Already within budget. {} is free: see the suggestions in Budget': 'पहले से बजट में है। {} बाकी हैं: बजट में सुझाव देखें', 'Budget plan: {}. Your design stays as it is until you apply the plan.': 'बजट प्लान: {}। जब तक आप प्लान लागू न करें, डिज़ाइन वैसा ही रहेगा।',
    '{} instead of {}': '{2} की जगह {1}', '{#} × {}': '{} × {}', '{}: {} instead of {}': '{1}: {3} की जगह {2}', '{}: {} quality instead of {}': '{1}: {3} की जगह {2} क्वालिटी', '{} instead of {}, {} quality': '{2} की जगह {1}, {3} क्वालिटी', '{}, {} quality': '{}, {} क्वालिटी', '{#} tables instead of {#}, for {#} guests': '{2} की जगह {1} टेबल, {3} मेहमानों के लिए',
    'Quality': 'क्वालिटी', 'Standard': 'स्टैंडर्ड', 'Premium': 'प्रीमियम', 'Luxury': 'लग्ज़री', '{} quality': '{} क्वालिटी', 'Better wood, cloth and fittings': 'बेहतर लकड़ी, कपड़ा और फिटिंग', 'The best material and a top maker': 'सबसे अच्छा सामान, बड़े ब्रांड का',
    'More comfortable to sit on': 'बैठने में ज़्यादा आराम', 'A better chair to relax in': 'आराम के लिए बेहतर कुर्सी', 'A better bed for good sleep': 'अच्छी नींद के लिए बेहतर बेड', 'Better chairs': 'बेहतर कुर्सियां', 'Better stools': 'बेहतर स्टूल', 'A nicer table for meals': 'खाने के लिए बेहतर टेबल', 'A nicer table in front of the sofa': 'सोफ़े के सामने बेहतर टेबल',
    'More space to work': 'काम के लिए ज़्यादा जगह', 'Room for bigger meetings': 'बड़ी मीटिंग के लिए जगह', 'A bigger picture': 'बड़ी स्क्रीन', 'More light and a better view': 'ज़्यादा रोशनी और बेहतर नज़ारा', 'A better first impression': 'आते ही अच्छा लगे', 'Better light in the evening': 'शाम को बेहतर रोशनी', 'Everybody can see': 'सबको दिखेगा', 'Everybody can hear': 'सबको सुनाई देगा',
    'More people can dance': 'ज़्यादा लोग नाच सकेंगे', 'A grander welcome': 'और शानदार स्वागत', 'A grand welcome': 'शानदार स्वागत', 'Better photos': 'बेहतर फ़ोटो', 'The centre of the wedding': 'शादी का सबसे खास हिस्सा', 'Cool in summer': 'गर्मी में ठंडक', 'Fresh air at a low cost': 'कम खर्च में हवा', 'Makes the room feel warm': 'कमरा अच्छा और अपना लगे',
    'Soft light in a corner': 'कोने में हल्की रोशनी', 'Space for books and small things': 'किताबों और छोटे सामान की जगह', 'Closed storage': 'बंद अलमारी', 'A place for keys and flowers': 'चाबी और फूल रखने की जगह', 'More space for clothes': 'कपड़ों के लिए ज़्यादा जगह', 'A place to get ready': 'तैयार होने की जगह', 'For a lamp and your phone': 'लैंप और फ़ोन रखने के लिए',
    'Something to watch': 'देखने के लिए टीवी', 'Makes the room look bigger': 'कमरा बड़ा लगे', 'Colour for an empty wall': 'खाली दीवार पर रंग', 'Storage without using the floor': 'फ़र्श घेरे बिना सामान की जगह', 'For ideas and plans': 'आइडिया और प्लान लिखने के लिए', 'For papers': 'कागज़ों के लिए', 'One more seat': 'एक और सीट',
    'Guests know they are in the right place': 'मेहमान सही जगह पहचान लें', 'Music for the evening': 'शाम के लिए संगीत', 'A place to dance': 'नाचने की जगह', 'Guests take photos home': 'मेहमान फ़ोटो साथ ले जाएं', 'A place for photos': 'फ़ोटो की जगह', 'Light effects on the stage': 'स्टेज पर लाइट इफ़ेक्ट', 'Shorter lines for food': 'खाने की लाइन छोटी',
    'Fresh food in front of the guests': 'मेहमानों के सामने ताज़ा खाना', 'Drinks for the guests': 'मेहमानों के लिए ड्रिंक', 'For the cake': 'केक के लिए'
  },

  quote: {
    'Copy quote': 'कोटेशन कॉपी करें', 'Download JSON': 'JSON डाउनलोड करें', 'Item': 'सामान', 'Details': 'जानकारी', 'Rate': 'रेट', 'Qty': 'संख्या', 'Subtotal': 'जोड़', 'Amount': 'रकम', 'Estimated total': 'अनुमानित कुल', 'Quote copied': 'कोटेशन कॉपी हो गया', 'Paste it in a message or email.': 'इसे मैसेज या ईमेल में पेस्ट करें।',
    '{=}: ESTIMATE ({=})': '{}: अनुमान ({})', '{=}: QUOTE ({=})': '{}: कोटेशन ({})', '{} ({})': '{} ({})', 'Qty: {#} @ {#} = {#}': 'संख्या: {} @ {} = {}', 'TOTAL ESTIMATED: {#}': 'अनुमानित कुल: {}',
    'Stage platform': 'स्टेज प्लेटफ़ॉर्म', 'Chair sash': 'कुर्सी का सैश', 'Table flowers': 'टेबल के फूल', '{#} wide': '{} चौड़ा', '{#} at each table': 'हर टेबल पर {}', '{#} piece': '{} पीस', '{#} with serving dishes': '{}, सर्विंग डिश के साथ', 'Floor, per m²': 'फ़र्श, प्रति मी²', '{#}, {}': '{}, {}',
    'View of the design': 'डिज़ाइन की तस्वीर', 'Prices are estimates, not a vendor quotation.': 'ये अनुमानित दाम हैं, वेंडर का कोटेशन नहीं।'
  },

  clothAndFlowers: {
    'Gold Brocade Zari Wrap': 'गोल्ड ब्रोकेड ज़री कपड़ा', 'Gold Brocade Zari': 'गोल्ड ब्रोकेड ज़री', 'Royal Sapphire Satin Wrap': 'रॉयल नीला साटन कपड़ा', 'Royal Sapphire Satin': 'रॉयल नीला साटन', 'Heavy Velvet Crimson Drape': 'भारी गहरा लाल मखमल', 'Heavy Velvet Crimson': 'भारी गहरा लाल मखमल', 'Pleated Ivory Silk Wrap': 'चुन्नट वाला आइवरी सिल्क', 'Pleated Ivory Silk': 'चुन्नट वाला आइवरी सिल्क', 'Crisp Cotton Linen Wrap': 'कॉटन लिनन कपड़ा', 'Crisp Cotton Linen': 'कॉटन लिनन',
    'Royal Silk Sash & Bow': 'रॉयल सिल्क सैश और बो', 'Crimson Velvet Tieback': 'गहरे लाल मखमल की पट्टी', 'Golden Organza Sheer Sash': 'सुनहरा ऑर्गेंज़ा सैश', 'Standard Tailored Chair Wrap': 'सादा कुर्सी कवर',
    'Imported Dutch Peonies & Orchids': 'इम्पोर्टेड पियोनी और ऑर्किड', 'Exotic Royal Orchids & Lilies': 'रॉयल ऑर्किड और लिली', 'Fresh Dutch Roses & Hydrangea': 'ताज़े डच गुलाब और हाइड्रेंजिया', "White Carnations & Baby's Breath": 'सफ़ेद कार्नेशन और जिप्सोफ़िला', 'Heritage Vedic Marigold & Jasmine': 'गेंदा और चमेली',
    'Italian Carrara White Marble': 'इटैलियन सफ़ेद मार्बल', 'Artisan Hardwood Walnut Parquet': 'अखरोट लकड़ी का पार्के', 'Heritage Royal Floral Woven Carpet': 'रॉयल फूलदार कारपेट', 'Plush Royal Red Velvet Carpet': 'रॉयल लाल मखमली कारपेट', 'Commercial Event Seamless Carpet': 'इवेंट वाला सादा कारपेट',
    'white roses hydrangea': 'सफ़ेद गुलाब और हाइड्रेंजिया', 'red roses orchid': 'लाल गुलाब और ऑर्किड', 'marigold jasmine': 'गेंदा और चमेली', 'blush peony': 'हल्के गुलाबी पियोनी'
  },

  priceList: {
    'office': 'ऑफ़िस', 'walkway': 'रास्ता', 'lighting': 'लाइटिंग', 'VENUE': 'जगह', 'Base Price: {#}': 'शुरुआती दाम: {}', 'Formula: {}': 'हिसाब: {}', '{}: {#}': '{}: {}',
    'base_price + (Math.PI * radius * radius * area_rate) + material_addon + centerpiece_addon': 'शुरुआती दाम + (एरिया × रेट) + मटीरियल + बीच की सजावट', 'base_price + (width * depth * area_rate) + material_addon': 'शुरुआती दाम + (चौड़ाई × गहराई × रेट) + मटीरियल', 'base_setup + (width * depth * area_rate) + shape_addon': 'शुरुआती दाम + (चौड़ाई × गहराई × रेट) + आकार', 'base_price + (length * rate_per_meter_drop)': 'शुरुआती दाम + (लंबाई × प्रति मीटर रेट)', 'width * length * rate_per_sqm': 'चौड़ाई × लंबाई × प्रति मी² रेट',
    'Round Banquet Table': 'गोल बैंक्वेट टेबल', 'Premium round banquet dining table with pleated cloth and gold rim trim. Dynamic pricing scales with surface area.': 'चुन्नट वाले कपड़े और सुनहरी किनारी वाला गोल टेबल। दाम साइज़ के हिसाब से।', 'Compact Bistro ({#} radius / {#} dia)': 'छोटा बिस्ट्रो (रेडियस {} / गोलाई {})', 'Standard Banquet ({#} radius / {#} dia)': 'स्टैंडर्ड बैंक्वेट (रेडियस {} / गोलाई {})', 'Executive Banquet ({#} radius / {#} dia)': 'बड़ा बैंक्वेट (रेडियस {} / गोलाई {})', 'Grand Imperial ({#} radius / {#} dia)': 'सबसे बड़ा शाही (रेडियस {} / गोलाई {})',
    'Rectangular Banquet Table': 'लंबा बैंक्वेट टेबल', 'Executive rectangular dining or conference table.': 'खाने या मीटिंग का लंबा टेबल।', 'Chiavari Banquet Chair': 'शियावरी बैंक्वेट कुर्सी', 'Classic Neoclassical wedding banquet chair with carved spindles and padded velvet cushion.': 'शादी वाली क्लासिक कुर्सी, नक्काशी और मखमली गद्दी के साथ।',
    'Royal Velvet Armchair': 'रॉयल मखमली आर्मचेयर', 'Luxurious padded dining armchair with curved shell back and arm support.': 'गोल पीठ और हत्थे वाली गद्देदार कुर्सी।', 'French Artisan Crossback Chair': 'फ़्रेंच क्रॉसबैक कुर्सी', 'Rustic French bistro wooden crossback chair with natural rattan cushion.': 'बेंत की गद्दी वाली लकड़ी की कुर्सी।', 'Modern Minimalist Dining Chair': 'मॉडर्न सादी डाइनिंग कुर्सी', 'Contemporary sleek chair with tapered metallic legs and leatherette finish.': 'पतले मेटल पैर और लेदरेट वाली मॉडर्न कुर्सी।',
    'Stage Platform & Mandap Riser': 'स्टेज और मंडप प्लेटफ़ॉर्म', 'Elevated wooden platform with front apron steps and gold rim trim. Price scales with platform area.': 'सीढ़ियों और सुनहरी किनारी वाला लकड़ी का ऊंचा प्लेटफ़ॉर्म। दाम एरिया के हिसाब से।', 'Velvet Stage Backdrop & Swag Valance': 'स्टेज के मखमली पर्दे और झालर', 'Imperial velvet stage drapery with gold tiebacks, swag valance, and sheer overlays. Scaled with curtain drop height.': 'सुनहरी पट्टी, झालर और जालीदार परत वाले मखमली पर्दे। दाम ऊंचाई के हिसाब से।',
    'Royal Maharaja Throne & Sofa Set': 'महाराजा सिंहासन और सोफ़ा सेट', 'Opulent hand-carved gold leaf royal set with tufted silk cushions, gold filigree crowns, and bolster pillows.': 'हाथ की नक्काशी वाला सुनहरा शाही सेट, सिल्क गद्दी और मसनद के साथ।', 'Central Grand Loveseat ({#})': 'बीच का बड़ा सोफ़ा ({})', 'Loveseat + 1 Flanking Throne Chair': 'सोफ़ा + साइड में 1 सिंहासन', 'Loveseat + 2 Flanking Throne Chairs (3-Piece Set)': 'सोफ़ा + साइड में 2 सिंहासन (3 पीस)',
    'Stage Floral Arch & Installations': 'स्टेज का फूलों का आर्च', 'Lush fresh floral arrangements and architectural arches.': 'ताज़े फूलों की सजावट और आर्च।', 'Monumental Floral Ring (3.2m Golden Torus)': 'फूलों की बड़ी रिंग (3.2 मी)', 'Double Corinthian Grand Floral Arch': 'खंभों वाला बड़ा फूलों का आर्च', 'Imperial 4-Pillar Floral Mandap Canopy': '4 खंभों वाला फूलों का मंडप',
    'Imperial Cascading Crystal Chandelier (Jhumer)': 'झरने जैसा शाही क्रिस्टल झूमर', 'Multi-tier sparkling crystal chandelier with gold armatures and 2700K warm incandescent glow.': 'कई परतों वाला चमकता क्रिस्टल झूमर, गर्म पीली रोशनी के साथ।', 'Modern Geometric Ring Chandelier': 'मॉडर्न रिंग झूमर', 'Interlocking brushed gold LED halo hoops with minimalist luxury aesthetics.': 'आपस में जुड़ी सुनहरी LED रिंग।', 'Sputnik Brass Starburst Chandelier': 'पीतल का स्पुतनिक झूमर', 'Mid-century brass starburst with exposed globe filaments.': 'तारे जैसा पीतल का झूमर, खुले बल्ब के साथ।', 'Gothic Glass & Wrought Iron Lantern': 'कांच और लोहे की लालटेन',
    'Central Grand Aisle Walkway': 'बीच का रास्ता', 'Center aisle runway with polished gold borders and decorative runners.': 'सुनहरे बॉर्डर और कारपेट वाला बीच का रास्ता।', 'Gourmet Buffet Catering Station': 'बुफ़े काउंटर', 'Elevated food display station with silver chafing dishes and pleated skirting.': 'सिल्वर डिश और चुन्नट वाले कपड़े का खाने का काउंटर।',
    'Modular Office Workstation Desk': 'ऑफ़िस वर्कस्टेशन डेस्क', 'Dual monitor ergonomic workstation with privacy screen and cable tray.': 'दो मॉनिटर वाला डेस्क, स्क्रीन और केबल ट्रे के साथ।', 'Compact Single Desk ({#})': 'छोटा डेस्क ({})', 'Standard Collaborative Desk ({#})': 'स्टैंडर्ड डेस्क ({})', 'Executive Management Pod ({#})': 'मैनेजर का बड़ा डेस्क ({})', 'Executive Swivel Ergonomic Chair': 'घूमने वाली ऑफ़िस कुर्सी', 'Chrome 5-star base swivel chair with breathable mesh back and adjustable lumbar.': 'जालीदार पीठ और कमर के सहारे वाली घूमने वाली कुर्सी।',
    'Corner Architectural Water Fountain': 'कोने का फव्वारा', 'Multi-tier cascading slate and stone water fountain with ambient acoustic water sound.': 'कई परतों वाला पत्थर का फव्वारा, पानी की हल्की आवाज़ के साथ।', 'Monumental Slate & Granite Waterfall': 'बड़ा स्लेट और ग्रेनाइट झरना', 'Dual Cascading Water Feature': 'दोहरा झरना', 'Compact Ceramic Water Basin': 'छोटा सिरेमिक फव्वारा', 'Frameless Architectural Glass Partition': 'बिना फ़्रेम का कांच पार्टीशन', 'Acoustic tempered architectural glass wall partition.': 'आवाज़ रोकने वाला मज़बूत कांच का पार्टीशन।',
    // Shown when the server's list cannot be read
    'Round banquet dining table with silk pleated skirting and gold trim. Price scales with area: Base + Area m² × Rate.': 'सिल्क की झालर और सुनहरी किनारी वाला गोल टेबल। दाम एरिया के हिसाब से।', 'Carved gold spindle chair with high-density velvet cushion.': 'सुनहरी नक्काशी और मखमली गद्दी वाली कुर्सी।', 'Elevated stage platform with curved front apron and steps. Scaled per m².': 'सीढ़ियों वाला ऊंचा स्टेज। दाम प्रति मी²।', 'Velvet Stage Backdrop Drapes': 'स्टेज के मखमली पर्दे', 'Opulent velvet drapery with gold tiebacks and valance.': 'सुनहरी पट्टी और झालर वाले मखमली पर्दे।', 'Stage Floral Arch Installation': 'स्टेज का फूलों का आर्च', 'Imperial Cascading Crystal Chandelier': 'झरने जैसा शाही क्रिस्टल झूमर', 'Central Aisle Walkway Runner': 'बीच के रास्ते का कारपेट'
  },

  picker: {
    'Change this item': 'इसे बदलें', 'Each': 'एक का दाम', 'In this hall': 'इस हॉल में', 'Keep this': 'यही रखें', 'Remove this table': 'यह टेबल हटाएं', 'Remove one chandelier': 'एक झूमर हटाएं', '↩ Reverted': '↩ वापस हो गया', 'Restored to original configuration.': 'पहले जैसा कर दिया।',
    'Active': 'अभी यही है', 'Similar': 'लगभग बराबर', 'Save {#}': '{} की बचत', 'Total: {#}': 'कुल: {}', 'Change {}': '{} बदलें', 'chandelier': 'झूमर', 'floral arch': 'फूलों का आर्च', 'flooring': 'फ़र्श', 'Venue Flooring': 'हॉल का फ़र्श', 'Flooring': 'फ़र्श',
    'Chiavari Imperial Gold': 'शियावरी शाही सुनहरी', 'Carved Gold Leaf': 'सुनहरी नक्काशी', 'Chiavari Chrome Silver': 'शियावरी क्रोम सिल्वर', 'Polished Silver': 'चमकदार सिल्वर', 'Matte Black Onyx Chair': 'मैट काली कुर्सी', 'Architectural Onyx': 'मैट काला', 'Royal Velvet Armchair (Crimson)': 'रॉयल मखमली आर्मचेयर (गहरा लाल)', 'Carved Gold Trim': 'सुनहरी नक्काशीदार किनारी', 'Wingback Shell': 'ऊंची पीठ', 'Royal Velvet Armchair (Sapphire)': 'रॉयल मखमली आर्मचेयर (नीलम नीला)', 'Silver Leaf': 'सिल्वर', 'Royal Blue Velvet': 'रॉयल नीला मखमल', 'French Crossback Wood': 'फ़्रेंच क्रॉसबैक लकड़ी', 'Mahogany Artisan Wood': 'महोगनी लकड़ी', 'Chiavari Emerald Velvet': 'शियावरी गहरा हरा मखमल', 'Deep Emerald': 'गहरा हरा', 'Chiavari Royal Brocade': 'शियावरी रॉयल ब्रोकेड', 'Gold Leaf': 'सुनहरी', 'Imperial Gold Cushion': 'शाही सुनहरी गद्दी',
    'Standard Banquet ({#})': 'स्टैंडर्ड बैंक्वेट ({})', 'Executive Banquet ({#})': 'बड़ा बैंक्वेट ({})', 'Grand Imperial ({#})': 'सबसे बड़ा शाही ({})', 'Compact Bistro ({#})': 'छोटा बिस्ट्रो ({})', 'Seats {#}': '{} लोग बैठें', 'Velvet Crimson Drape': 'गहरा लाल मखमल', 'Gold Brocade': 'गोल्ड ब्रोकेड', 'Metallic Gold Brocade': 'चमकदार गोल्ड ब्रोकेड', 'Grand {#} Surface': 'बड़ा {} टेबल', 'Sapphire': 'नीलम नीला', 'High Royal Table': 'शाही टेबल', 'Dark Marble': 'काला मार्बल', 'Modern Minimalist': 'मॉडर्न और सादा', 'Rectangular Executive Banquet': 'लंबा बैंक्वेट टेबल', 'Long Presidential Table': 'लंबा टेबल',
    'Imperial Cascading Crystals ({=})': 'झरने जैसे क्रिस्टल ({})', '4-Tier Crystal Pendants': '4 परत क्रिस्टल', 'Gold Crown': 'सुनहरा ताज', 'Cathedral Grand Hall Coverage': 'बड़े हॉल के लिए', 'Sleek LED Modern Rings ({=})': 'मॉडर्न LED रिंग ({})', 'Concentric Golden Glowing Rings': 'चमकती सुनहरी रिंग', 'Streamlined Modern Ambient Fixtures': 'सादी मॉडर्न लाइट', 'Classic Crystal Globe ({=})': 'क्लासिक क्रिस्टल गोला ({})', 'Faceted Royal Crystal Spheres': 'कटे हुए क्रिस्टल गोले',
    'Royal Maharaja Central Throne': 'महाराजा सिंहासन, बीच में', 'Single Loveseat': 'एक सोफ़ा', 'Carved Gold & Crimson': 'सुनहरी नक्काशी और गहरा लाल', 'Double Imperial Thrones': 'दो शाही सिंहासन', 'King & Queen Thrones': 'राजा-रानी सिंहासन', 'Triple Royal Ensemble': 'तीन पीस शाही सेट', 'Central Loveseat + 2 Royal Side Thrones': 'बीच में सोफ़ा + साइड में 2 सिंहासन', 'Ivory Silk Maharaja Throne': 'आइवरी सिल्क महाराजा सिंहासन', 'Pure Ivory Silk': 'शुद्ध आइवरी सिल्क',
    'Grand Curved Platform ({#})': 'बड़ा गोल स्टेज ({})', 'Curved Front Apron': 'आगे से गोल', 'Gold Edge Trim': 'सुनहरी किनारी', 'Standard Mandap ({#})': 'स्टैंडर्ड मंडप ({})', 'Curved Apron': 'आगे से गोल', 'Classical Scale': 'आम साइज़', 'Intimate Stage ({#})': 'छोटा स्टेज ({})', 'Rectangular Riser': 'सीधा प्लेटफ़ॉर्म', 'Streamlined': 'सादा', 'Tiered Royal Oval ({#})': 'सीढ़ीदार अंडाकार ({})', '3-Tier Royal Steps': '3 परत सीढ़ियां', 'Imperial Mandap': 'शाही मंडप',
    'Double Corinthian Grand Arch': 'खंभों वाला बड़ा आर्च', 'Fluted Columns': 'धारीदार खंभे', 'White Roses & Hydrangea': 'सफ़ेद गुलाब और हाइड्रेंजिया', 'Double Corinthian': 'खंभों वाला आर्च', 'Royal Red Roses': 'लाल गुलाब', 'Crimson Velvet Roses & Fresh Foliage': 'गहरे लाल गुलाब और ताज़ी पत्तियां', 'Monumental 3.2m Floral Ring': '3.2 मी की फूलों की रिंग', 'Continuous Circular Ring of Blooms': 'पूरी गोल फूलों की रिंग', 'Imperial 4-Pillar Mandap Canopy': '4 खंभों वाला शाही मंडप', 'Full 4-Pillar Overhead Floral Canopy': '4 खंभों पर फूलों की छतरी',
    '{#} Grand Drop': '{} लंबे पर्दे', 'Velvet Crimson': 'गहरा लाल मखमल', 'Pleated Velvet': 'चुन्नट वाला मखमल', 'Gold Tiebacks': 'सुनहरी पट्टी', 'Midnight Navy': 'गहरा नेवी नीला', 'Starlit Evening Drama': 'तारों भरी शाम जैसा', 'Deep Navy': 'गहरा नेवी नीला', 'Regal Gold Velvet': 'शाही सुनहरा मखमल', 'Swag Valance': 'झालर', '{#} Intimate Drop': '{} छोटे पर्दे', 'Streamlined Height for Medium Halls': 'बीच के साइज़ वाले हॉल के लिए', '{#} Cathedral Height': '{} बहुत ऊंचे पर्दे', 'Monumental Palace Ceiling Drop': 'महल जैसी ऊंची छत के लिए',
    'Royal Red Velvet Carpet ({#})': 'रॉयल लाल मखमली कारपेट ({})', 'Plush Velvet Runner': 'नरम मखमली कारपेट', 'Gold Piping': 'सुनहरी किनारी', 'Inlaid Black Marble & Gold ({#})': 'काला मार्बल और सुनहरी पट्टी ({})', 'Polished Black Marble': 'चमकदार काला मार्बल', 'Brass Inlay': 'पीतल की पट्टी', 'Natural Walnut Wood Runner ({#})': 'अखरोट लकड़ी का रास्ता ({})', 'Artisan Wood Planks': 'लकड़ी के तख्ते', 'Satin Finish': 'साटन फ़िनिश', 'Royal Red Carpet (Streamlined {#})': 'रॉयल लाल कारपेट (पतला {})', 'Optimized Aisle': 'पतला रास्ता', 'High Guest Space': 'मेहमानों के लिए ज़्यादा जगह',
    'High-Gloss Polished': 'बहुत चमकदार', 'Gold Veining ({#})': 'सुनहरी धारियां ({})', 'Warm Wood Planks': 'गर्म रंग की लकड़ी', 'Satin Lacquer ({#})': 'साटन पॉलिश ({})', 'Intricate Woven Floral Motif ({#})': 'बारीक फूलदार बुनाई ({})', 'Classic Wedding Red Velvet ({#})': 'शादी वाला लाल मखमल ({})', 'Clean Durable Charcoal Event Pile ({#})': 'मज़बूत गहरा ग्रे कारपेट ({})'
  },

  aiModel: {
    'Make a 3D model with AI': 'AI से 3D मॉडल बनाएं', 'What should it replace?': 'किसकी जगह लगाना है?', 'All chairs': 'सारी कुर्सियां', 'All tables': 'सारे टेबल', 'Stage decor': 'स्टेज की सजावट', 'Describe it': 'बताएं कैसा हो', 'A royal gold banquet chair with a crimson velvet cushion': 'गहरे लाल मखमल की गद्दी वाली रॉयल सुनहरी कुर्सी',
    'Royal gold chair': 'रॉयल सुनहरी कुर्सी', 'Oak chair': 'ओक की कुर्सी', 'Marble table': 'मार्बल टेबल', 'Improve my description': 'विवरण बेहतर करें', 'Extracting...': 'समझा जा रहा है...', 'What the AI understood': 'AI ने क्या समझा', 'Use this description': 'यही विवरण इस्तेमाल करें', 'Generate model': 'मॉडल बनाएं',
    'Contacting the model server': 'मॉडल सर्वर से संपर्क हो रहा है', 'This can take a few minutes': 'इसमें कुछ मिनट लग सकते हैं', 'Adding it to the room': 'कमरे में जोड़ा जा रहा है', 'No model was made': 'मॉडल नहीं बना', 'The model server did not finish. Try again later.': 'मॉडल सर्वर काम पूरा नहीं कर पाया। बाद में कोशिश करें।', 'The server did not answer': 'सर्वर ने जवाब नहीं दिया', 'Model added': 'मॉडल जोड़ दिया',
    'Custom models in the scene': 'आपके बनाए मॉडल', 'None yet. The hall uses the built-in models.': 'अभी कोई नहीं। हॉल में ऐप के अपने मॉडल लगे हैं।', 'Groq API key': 'Groq API key', 'Checking': 'देखा जा रहा है', 'Connected': 'जुड़ा है', 'Not set': 'नहीं डाली', 'Key saved (Active)': 'key सेव है (चालू)', 'Optional. With a key, prompts are read by a language model instead of built-in rules.': 'ज़रूरी नहीं। key डालने पर आपकी बात AI पढ़ेगा, नहीं तो ऐप के अपने नियम।',
    'Please enter a valid Groq API Key (gsk_...)': 'सही Groq API key डालें (gsk_...)', 'Key saved. Prompts are now read by the language model.': 'key सेव हो गई। अब आपकी बात AI पढ़ेगा।', 'Key not saved': 'key सेव नहीं हुई', 'Please enter a description for the 3D model first.': 'पहले लिखें कि 3D मॉडल कैसा हो।', 'Please enter a description for the 3D model.': 'लिखें कि 3D मॉडल कैसा हो।'
  },

  shareAndFiles: {
    'Save and share': 'सेव और शेयर', 'For a client': 'क्लाइंट के लिए', 'Photo and quote as PDF': 'फ़ोटो और कोटेशन की PDF', 'Download photo (PNG)': 'फ़ोटो डाउनलोड करें (PNG)', 'Copy design link': 'डिज़ाइन का लिंक कॉपी करें', 'For a PDF, choose “Save as PDF” in the print window. The link holds the whole design.': 'PDF के लिए प्रिंट विंडो में “Save as PDF” चुनें। लिंक में पूरा डिज़ाइन होता है।',
    'Files': 'फ़ाइलें', 'Save design as a file': 'डिज़ाइन को फ़ाइल में सेव करें', 'Open a design file': 'डिज़ाइन की फ़ाइल खोलें', 'Download 3D file (.glb)': '3D फ़ाइल डाउनलोड करें (.glb)', 'Advanced': 'एडवांस्ड', 'Edit scene data (JSON)': 'सीन डेटा बदलें (JSON)', 'Scene data': 'सीन डेटा',
    'Link copied': 'लिंक कॉपी हो गया', 'Your own 3D files are not part of the link.': 'आपकी अपनी 3D फ़ाइलें लिंक में नहीं जातीं।', 'Anyone who can open this app can open the design from it.': 'जो भी यह ऐप खोल सकता है, वह इससे डिज़ाइन खोल सकता है।', 'Link not copied': 'लिंक कॉपी नहीं हुआ', 'This browser blocked it. Use “Save as file” instead.': 'ब्राउज़र ने रोक दिया। इसकी जगह डिज़ाइन को फ़ाइल में सेव करें।',
    'Could not open the file': 'फ़ाइल नहीं खुली', 'It is not a design file.': 'यह डिज़ाइन की फ़ाइल नहीं है।', 'The file is too big to be a design.': 'डिज़ाइन के लिए यह फ़ाइल बहुत बड़ी है।',
    'Applied': 'लागू हो गया', 'Anything missing or out of range was set to a safe value.': 'जो कमी या गलत था, उसे सही मान पर रख दिया।', 'Not applied': 'लागू नहीं हुआ', 'Unexpected {=}': 'JSON में गलती है: {}', 'Expected {=}': 'JSON में गलती है: {}', 'Copied': 'कॉपी हो गया', 'The scene data is on the clipboard.': 'सीन डेटा कॉपी हो गया है।'
  },

  compare: {
    'Compare': 'तुलना करें', 'Compare before and after': 'पहले और बाद की तुलना करें', 'Before and after': 'पहले और बाद में', 'Compare the design now with': 'अभी के डिज़ाइन की तुलना किससे करें',
    'The design as you opened it': 'डिज़ाइन, जैसा खोला था', 'Remembered, {}': 'याद रखा गया, {}', 'Your other designs': 'आपके बाकी डिज़ाइन', 'Design': 'डिज़ाइन', 'Before': 'पहले', 'After': 'बाद में',
    'The price is the same': 'कीमत वही है', 'After costs {#} more': 'बाद वाला {} महंगा है', 'After costs {#} less': 'बाद वाला {} सस्ता है', 'What changed': 'क्या बदला',
    'Nothing yet. These two versions are the same. Change something in the room, then compare again.': 'अभी कुछ नहीं। दोनों एक जैसे हैं। कमरे में कुछ बदलें, फिर तुलना करें।',
    'Remember this version': 'इसे याद रखें', 'Remembered. Change the design, then compare again.': 'याद रख लिया। डिज़ाइन बदलें, फिर तुलना करें।', 'Download comparison': 'तुलना डाउनलोड करें', 'Apply this plan': 'यह प्लान लागू करें',
    'Budget plan: {}. Your design stays as it is until you apply the plan.': 'बजट प्लान: {}। जब तक आप प्लान लागू नहीं करते, डिज़ाइन वैसा ही रहेगा।',
    'The rooms differ in size, so both are shown from the same standard view.': 'दोनों कमरों का साइज़ अलग है, इसलिए दोनों को एक ही आम कोण से दिखाया है।',
    'That design could not be opened. Choose another one.': 'वह डिज़ाइन नहीं खुला। कोई और चुनें।', 'Divider between before and after': 'पहले और बाद के बीच की लाइन', '{#} before, {#} after': '{} पहले, {} बाद में',
    '{} to {}': '{1} से {2}', 'another shade of {}': '{} का दूसरा शेड', 'now counted': 'अब जुड़ रही है', 'no longer counted': 'अब नहीं जुड़ रही', 'Floor price': 'फ़र्श की कीमत', 'Room type': 'कमरे का प्रकार', 'Room shape': 'कमरे का आकार',
    'rectangle': 'आयत', 'L shape, {} corner cut': 'L आकार, {} कोना कटा', 'back right': 'पीछे दायां', 'back left': 'पीछे बायां', 'front right': 'आगे दायां', 'front left': 'आगे बायां', 'Corner cut': 'कटा कोना', 'moved or changed': 'खिसकी या बदली',
    'Wood': 'लकड़ी', 'Light wood': 'हल्की लकड़ी', 'set of {#}': '{} का सेट', 'now {}': 'अब {}', 'back to natural': 'फिर से असली रंग', 'moved': 'खिसकाया', 'added': 'जोड़ा', 'changed': 'बदला',
    'added {#}': '{} जोड़े', 'removed {#}': '{} हटाए', 'changed to {}': '{} में बदला', '{} ({#})': '{1} ({2})', '{#} items moved': '{} चीज़ें खिसकाईं', 'Moved: {}': 'खिसकाया: {}', 'Your own {} model': 'आपका अपना {} मॉडल', 'Small details': 'छोटे-मोटे बदलाव',
    'Table shape': 'टेबल का आकार', 'Table width': 'टेबल की चौड़ाई', 'Table layout': 'टेबल लगाने का तरीका', 'Tablecloth fabric': 'मेज़पोश का कपड़ा', 'Chairs at each table': 'हर टेबल पर कुर्सियां', 'Chandelier style': 'झूमर का स्टाइल', 'Aisle width': 'रास्ते की चौड़ाई', 'Curtain style': 'पर्दे का स्टाइल', 'Stage shape': 'स्टेज का आकार', 'Flower colour': 'फूलों का रंग', 'Ceiling height': 'छत की ऊंचाई',
    'living room': 'लिविंग रूम'
  },

  roomFacts: {
    'Seats': 'सीटें', 'sq ft': 'वर्ग फ़ीट', 'ft': 'फ़ीट', 'm²': 'मी²', 'm': 'मी', 'Change': 'बदलें', 'See, add or remove items': 'सामान देखें, जोड़ें या हटाएं', '{#} tables': '{} टेबल',
    'The nearest this room can get is {#}.': 'यह कमरा ज़्यादा से ज़्यादा {} के करीब जा सकता है।', 'Added {#} seats': '{} सीटें जोड़ीं', 'Removed {#} seats': '{} सीटें हटाईं',
    'There is no free space for more. Make the room bigger or move things.': 'और जगह खाली नहीं है। कमरा बड़ा करें या सामान खिसकाएं।', 'The other seats are locked, or are sofas that seat more.': 'बाकी सीटें लॉक हैं, या ज़्यादा लोगों वाले सोफ़े हैं।', 'That is the most that fit in this hall.': 'इस हॉल में इससे ज़्यादा नहीं आते।'
  },

  deleting: {
    'Delete “{=}”? It is also deleted from your account. This cannot be undone.': '“{}” को हटाएं? यह आपके अकाउंट से भी मिट जाएगा। यह वापस नहीं हो सकता।', 'Too big for this room': 'इस कमरे के लिए बहुत बड़ा है', 'the end of the wall': 'दीवार के सिरे',
    'Your rate lists are only on this device and are not in your account. They stay here unless you tick this.': 'आपकी रेट लिस्ट सिर्फ़ इसी डिवाइस पर हैं, अकाउंट में नहीं। टिक न करने पर वे यहीं रहेंगी।', 'Also delete my rate lists. This cannot be undone.': 'मेरी रेट लिस्ट भी मिटा दें। यह वापस नहीं हो सकता।'
  },

  tools: { 'Hand or edit': 'हाथ या एडिट', 'Hand': 'हाथ', 'Edit': 'एडिट', 'Only look around; nothing can be picked up (H)': 'सिर्फ़ घूमकर देखें; कोई सामान नहीं उठेगा (H)', 'Click and drag things (E)': 'सामान चुनें और खींचें (E)' },

  walk: {
    'Walk inside': 'अंदर चलें', 'W A S D or arrows to walk, Shift to go faster. Drag, or Q and E, to look around.': 'चलने के लिए W A S D या तीर, तेज़ चलने के लिए Shift। देखने के लिए खींचें, या Q और E दबाएं।',
    'Use the pad to walk. Drag to look around.': 'चलने के लिए गोल पैड, देखने के लिए स्क्रीन खींचें।', 'Exit': 'बाहर आएं', 'Exit (Esc)': 'बाहर आएं (Esc)', 'Walking inside the room': 'कमरे के अंदर चल रहे हैं'
  },

  roomShape: {
    'Shape': 'आकार', 'L shape': 'L आकार', 'Top left corner cut away': 'ऊपर का बायां कोना कटा', 'Top right corner cut away': 'ऊपर का दायां कोना कटा', 'Bottom left corner cut away': 'नीचे का बायां कोना कटा', 'Bottom right corner cut away': 'नीचे का दायां कोना कटा',
    'Which corner is cut away, seen from above': 'ऊपर से देखने पर कौन सा कोना कटा है', 'Cut width': 'कटे कोने की चौड़ाई', 'Cut length': 'कटे कोने की लंबाई', 'Inner walls': 'अंदर की दीवारें', 'Add wall': 'दीवार जोड़ें', 'Wall {#}': 'दीवार {}',
    'Select in the room, then drag it': 'कमरे में चुनें, फिर खींचकर खिसकाएं', 'Doorway': 'आने-जाने की जगह', 'Doorway position': 'आने-जाने की जगह कहां हो', 'Turn': 'घुमाएं', 'Turn wall {#}': 'दीवार {} घुमाएं', 'Delete wall {#}': 'दीवार {} हटाएं',
    'Inner wall': 'अंदर की दीवार', 'Inner wall removed': 'अंदर की दीवार हटा दी', 'an inner wall': 'अंदर की दीवार', 'the cut-away corner': 'कटे कोने', 'No more walls': 'और दीवार नहीं जुड़ेगी', 'A room can hold {#} inner walls.': 'एक कमरे में अंदर की {} दीवारें आ सकती हैं।',
    'The wall was added but overlaps {}.': 'दीवार जोड़ दी, पर वह {} से टकरा रही है।', 'Rough estimate, per metre': 'मोटा अंदाज़ा, प्रति मीटर', 'The banquet hall stays a plain rectangle': 'बैंक्वेट हॉल चौकोर ही रहता है', 'The room is a rectangle already': 'कमरा पहले से चौकोर है', 'The room is a rectangle': 'कमरा अब चौकोर है',
    'The room is L-shaped; change it in the Room panel': 'कमरा L आकार का है; कमरा पैनल में इसे बदलें', 'Removed {#} inner wall': 'अंदर की {} दीवार हटाई', 'Removed {#} inner walls': 'अंदर की {} दीवारें हटाईं', 'There is no inner wall here': 'यहां अंदर की कोई दीवार नहीं है',
    'Added {#} inner wall; drag to move': 'अंदर की {} दीवार जोड़ी; खींचकर खिसकाएं', 'Added {#} inner walls; drag to move': 'अंदर की {} दीवारें जोड़ीं; खींचकर खिसकाएं'
  },

  photoColours: {
    'Colours from a photo': 'फ़ोटो से रंग', 'Choose a photo': 'फ़ोटो चुनें', 'Choose another photo': 'दूसरी फ़ोटो चुनें', 'You can also drop or paste a photo here. It stays on this device and is not saved.': 'फ़ोटो यहां खींचकर या पेस्ट करके भी डाल सकते हैं। वह इसी डिवाइस पर रहती है और सेव नहीं होती।',
    'Photo for colours': 'रंगों के लिए फ़ोटो', 'Your photo': 'आपकी फ़ोटो', 'Remove the photo': 'फ़ोटो हटाएं', 'Colours found: {}': 'मिले रंग: {}', '{}, {#} of the photo': '{1}, फ़ोटो का {2}', 'Reading the photo': 'फ़ोटो पढ़ी जा रही है',
    'This is not a photo. Use a JPG, PNG or WebP picture.': 'यह फ़ोटो नहीं है। JPG, PNG या WebP चुनें।', 'This photo is over 15 MB. Use a smaller one.': 'यह फ़ोटो 15 MB से बड़ी है। छोटी चुनें।', 'This photo cannot be opened. Take a screenshot of it and use that.': 'यह फ़ोटो नहीं खुलती। इसका स्क्रीनशॉट लेकर वह डालें।',
    'This picture is too small or see-through. Use another one.': 'यह तस्वीर बहुत छोटी या पारदर्शी है। दूसरी चुनें।', 'Save the photo on this device first, then drop the file here.': 'पहले फ़ोटो इसी डिवाइस पर सेव करें, फिर फ़ाइल यहां डालें।', 'Tap a line to change its colour.': 'रंग बदलने के लिए लाइन पर टैप करें।',
    'No change': 'कोई बदलाव नहीं', 'Any colour': 'कोई भी रंग', 'Any colour for {}': '{} के लिए कोई भी रंग', 'Colour for {}': '{} का रंग', 'Mix again': 'फिर से मिलाएं', 'Use these colours': 'ये रंग लगाएं',
    'Total price goes up by {#}: the chair frame is a different finish.': 'कुल कीमत {} बढ़ेगी: कुर्सी के फ़्रेम की फ़िनिश अलग है।', 'Total price goes down by {#}: the chair frame is a different finish.': 'कुल कीमत {} घटेगी: कुर्सी के फ़्रेम की फ़िनिश अलग है।',
    'Locked things keep their colour.': 'लॉक की हुई चीज़ों का रंग वही रहेगा।', 'Nothing to change': 'बदलने को कुछ नहीं', 'The room already has these colours.': 'कमरे में पहले से यही रंग हैं।', 'Colours from your photo are in the room': 'आपकी फ़ोटो के रंग कमरे में लग गए',
    'Tablecloths': 'मेज़पोश', 'Chair cushions': 'कुर्सियों की गद्दियां', 'Chair sashes': 'कुर्सियों के सैश', 'Chair frames': 'कुर्सियों के फ़्रेम', 'Second flowers': 'दूसरे फूल', 'Sofas and armchairs': 'सोफ़े और आर्मचेयर', 'Table covers': 'टेबल के कवर', 'Wood furniture and doors': 'लकड़ी का फ़र्नीचर और दरवाज़े'
  },

  vendorRates: {
    'Prices used in this design': 'इस डिज़ाइन के रेट', 'Sample prices': 'नमूना रेट', '{=} (saved in this design)': '{} (इस डिज़ाइन में सेव)', 'New list': 'नई लिस्ट', 'Edit details': 'जानकारी बदलें', 'Save as my list': 'मेरी लिस्ट में सेव करें', '{=} copy': '{} की कॉपी',
    'The app’s own prices are only samples. Make a list to type in what your vendors charge; you can keep one for each city or vendor.': 'ऐप के रेट सिर्फ़ नमूना हैं। लिस्ट बनाकर अपने वेंडर के रेट भरें; हर शहर या वेंडर की अलग लिस्ट रख सकते हैं।',
    'These rates came with the design. Save them as your list to change them.': 'ये रेट डिज़ाइन के साथ आए हैं। बदलने के लिए इन्हें अपनी लिस्ट में सेव करें।', 'Raise or lower all sample prices by': 'सारे नमूना रेट इतने बढ़ाएं या घटाएं', 'Only for items without your own rate. Use a minus sign to lower.': 'सिर्फ़ उन चीज़ों पर, जिनका आपका रेट नहीं भरा। घटाने के लिए माइनस लगाएं।',
    'Download as Excel sheet (CSV)': 'Excel शीट (CSV) डाउनलोड करें', 'Open a filled sheet': 'भरी हुई शीट खोलें', 'Filled rate sheet': 'भरी हुई रेट शीट', '{#} rate read': '{} रेट पढ़ा', '{#} rates read': '{} रेट पढ़े', '{} line skipped:': '{} लाइन छोड़ी:', '{} lines skipped:': '{} लाइनें छोड़ीं:', '{#} rate read, {#} line skipped: {}': '{} रेट पढ़ा, {} लाइन छोड़ी: {}', '{#} rates read, {#} line skipped: {}': '{} रेट पढ़े, {} लाइन छोड़ी: {}', '{#} rates read, {#} lines skipped: {}': '{} रेट पढ़े, {} लाइनें छोड़ीं: {}', '{#} rate read, {#} lines skipped: {}': '{} रेट पढ़ा, {} लाइनें छोड़ीं: {}', 'and {#} more': 'और {} बाकी',
    'Line {#}: no item called “{=}”': 'लाइन {}: “{}” नाम की कोई चीज़ नहीं', 'Line {#}: “{=}” is not a price': 'लाइन {}: “{}” कीमत नहीं है', 'Your rate ({})': 'आपका रेट ({})', 'In this design': 'इस डिज़ाइन में', 'Search: chair, carpet, sofa': 'खोजें: कुर्सी, कारपेट, सोफ़ा', 'Search prices': 'रेट खोजें', 'No item with that name.': 'इस नाम की कोई चीज़ नहीं।',
    '{}, sample {#}': '{1}, नमूना {2}', 'Sample': 'नमूना', 'Type a price, for example 1250': 'कीमत लिखें, जैसे 1250', 'Leave empty if your chair rate includes it.': 'अगर कुर्सी के रेट में शामिल है, तो खाली छोड़ें।', 'Type 0 if your vendor has no such charge.': 'अगर वेंडर इसका पैसा नहीं लेता, तो 0 लिखें।',
    'Name of the list': 'लिस्ट का नाम', 'For example: Wedding season': 'जैसे: शादी का सीज़न', 'City': 'शहर', 'Vendor (optional)': 'वेंडर (ज़रूरी नहीं)', 'Phone (kept private)': 'फ़ोन (किसी को नहीं दिखेगा)', 'Rates are in': 'रेट किसमें हैं', 'Rupees (₹)': 'रुपये (₹)', 'Dollars ($)': 'डॉलर ($)', 'Make the list': 'लिस्ट बनाएं', 'Cancel': 'रहने दें', 'My rates': 'मेरे रेट',
    'Too many lists': 'बहुत ज़्यादा लिस्ट', 'You can keep {#} rate lists. Delete one first.': '{} रेट लिस्ट रख सकते हैं। पहले एक हटाएं।', 'Delete the list “{=}”? Designs that use it keep the prices they were saved with.': 'लिस्ट “{}” हटाएं? इसे इस्तेमाल करने वाले डिज़ाइन के रेट वैसे ही रहेंगे।',
    'Could not open the sheet': 'शीट नहीं खुली', 'The file is too big to be a rate sheet.': 'रेट शीट के लिए यह फ़ाइल बहुत बड़ी है।', 'This is an Excel workbook. In Excel choose Save As, then CSV, and open that file.': 'यह Excel की फ़ाइल है। Excel में Save As से CSV चुनकर सेव करें, फिर वह फ़ाइल खोलें।', 'Rates not saved': 'रेट सेव नहीं हुए', 'Storage is full or blocked. Download the sheet to keep them.': 'स्टोरेज भर गया या बंद है। रेट रखने के लिए शीट डाउनलोड करें।',
    'All prices are sample prices, not a vendor quotation.': 'सारे रेट नमूना हैं, किसी वेंडर का कोटेशन नहीं।', 'All prices are rates from {=}.': 'सारे रेट {} के हैं।', 'All prices are rates from {=}, updated {}.': 'सारे रेट {} के हैं, {} को बदले गए।', '{#} of {#} prices is from {=}; the rest are samples, not a vendor quotation.': '{2} में से {1} रेट {3} का है; बाकी नमूना हैं, वेंडर का कोटेशन नहीं।', '{#} of {#} prices are from {=}; the rest are samples, not a vendor quotation.': '{2} में से {1} रेट {3} के हैं; बाकी नमूना हैं, वेंडर का कोटेशन नहीं।',
    'Sample prices are raised by {#}.': 'नमूना रेट {} बढ़ाए गए हैं।', 'Sample prices are lowered by {#}.': 'नमूना रेट {} घटाए गए हैं।', '{} (sample)': '{} (नमूना)', 'QUOTE': 'कोटेशन', 'ESTIMATE': 'अंदाज़ा', '{}, your rate': '{}, आपका रेट', '{}, sample price': '{}, नमूना रेट',
    'per piece': 'प्रति पीस', 'per table': 'प्रति टेबल', 'per chair': 'प्रति कुर्सी', 'extra per chair': 'प्रति कुर्सी अतिरिक्त', 'per stage': 'प्रति स्टेज', 'extra per stage': 'प्रति स्टेज अतिरिक्त', 'per m²': 'प्रति मी²', 'per set': 'प्रति सेट', 'per metre': 'प्रति मीटर', 'per metre of height': 'ऊंचाई के प्रति मीटर', 'per hall': 'प्रति हॉल',
    'Hall tables': 'हॉल की टेबल', 'Hall chairs': 'हॉल की कुर्सियां', 'Floors': 'फ़र्श', 'Hall table, up to {#} wide': 'हॉल की टेबल, {} तक चौड़ी', 'Hall table, {#} to {#} wide': 'हॉल की टेबल, {} से {} चौड़ी', 'Hall table, {#} or wider': 'हॉल की टेबल, {} या ज़्यादा चौड़ी',
    'Hall chair: Chiavari': 'हॉल की कुर्सी: चियावरी', 'Hall chair: Modern': 'हॉल की कुर्सी: मॉडर्न', 'Hall chair: Crossback': 'हॉल की कुर्सी: क्रॉसबैक', 'Hall chair: Velvet armchair': 'हॉल की कुर्सी: वेलवेट आर्मचेयर', 'Gold frame': 'सुनहरा फ़्रेम', 'Gold frame on a velvet armchair': 'वेलवेट आर्मचेयर पर सुनहरा फ़्रेम', 'Chrome frame': 'क्रोम फ़्रेम', 'Velvet seat': 'वेलवेट की सीट',
    'Stage: setting up': 'स्टेज: लगाने का खर्च', 'Stage: platform': 'स्टेज: प्लेटफ़ॉर्म', 'Stage: curved front': 'स्टेज: आगे से गोल', 'Stage: tiered oval front': 'स्टेज: सीढ़ीदार अंडाकार', 'Stage sofa, {#} piece': 'स्टेज का सोफ़ा, {} पीस', 'Stage sofa, {#} pieces': 'स्टेज का सोफ़ा, {} पीस', 'Stage curtains: setting up': 'स्टेज के पर्दे: लगाने का खर्च', 'Stage curtains: height': 'स्टेज के पर्दे: ऊंचाई',
    'Stage flower arch: ring': 'स्टेज के फूलों का आर्च: रिंग', 'Stage flower arch: double arch': 'स्टेज के फूलों का आर्च: दोहरा', 'Stage flower arch: canopy': 'स्टेज के फूलों का आर्च: कैनोपी'
  },

  account: {
    'Your account': 'आपका अकाउंट', 'With an account your designs are also kept on this site, and you can open them on another phone or computer. The studio works without one too.': 'अकाउंट से आपके डिज़ाइन इस साइट पर भी रहते हैं, और दूसरे फ़ोन या कंप्यूटर पर खुल सकते हैं। स्टूडियो बिना अकाउंट के भी चलता है।',
    'You were signed out. Your designs are safe on this device; sign in to sync them.': 'आप साइन आउट हो गए। डिज़ाइन इस डिवाइस पर सुरक्षित हैं; सिंक के लिए साइन इन करें।', 'Sign in': 'साइन इन', 'Create account': 'अकाउंट बनाएं', 'Name or email': 'नाम या ईमेल', 'Password': 'पासवर्ड', 'Show password': 'पासवर्ड दिखाएं', '{} is needed': '{} ज़रूरी है',
    'Use at least 8 characters. Keep the password safe: only the person who runs this site can set a new one for you.': 'कम से कम 8 अक्षर रखें। पासवर्ड संभालकर रखें: नया पासवर्ड सिर्फ़ साइट चलाने वाला दे सकता है।', 'The server cannot be reached. Try again.': 'सर्वर से संपर्क नहीं हुआ। फिर कोशिश करें।', 'The server did not answer. Try again.': 'सर्वर ने जवाब नहीं दिया। फिर कोशिश करें।',
    'Sync now': 'अभी सिंक करें', 'Syncing': 'सिंक हो रहा है', 'Up to date': 'सब सिंक है', 'All designs are in your account': 'सारे डिज़ाइन आपके अकाउंट में हैं', '{#} waiting': '{} बाकी', 'Offline, saved on this device': 'ऑफ़लाइन, इस डिवाइस पर सेव है', 'The server is busy, saved on this device': 'सर्वर व्यस्त है, इस डिवाइस पर सेव है', 'This device is full. Delete a design you do not need.': 'इस डिवाइस में जगह नहीं है। कोई बेकार डिज़ाइन हटाएं।',
    '“{=}” is too big for your account. It is saved on this device.': '“{}” अकाउंट के लिए बहुत बड़ा है। वह इस डिवाइस पर सेव है।', '“{=}” could not be put in your account.': '“{}” अकाउंट में नहीं जा सका।', '“{=}” in your account cannot be read here. Reload the page to get the newest app.': 'अकाउंट का “{}” यहां नहीं खुलता। नया ऐप पाने के लिए पेज दोबारा खोलें।',
    'Designs on this device': 'इस डिवाइस के डिज़ाइन', 'Put the design on this device in your account?': 'इस डिवाइस का डिज़ाइन अकाउंट में रखें?', 'Put your {#} designs in your account?': 'अपने {} डिज़ाइन अकाउंट में रखें?', 'Yes, put them in': 'हां, रख दें', 'No, only here': 'नहीं, सिर्फ़ यहीं', '{#} design is only on this device.': '{} डिज़ाइन सिर्फ़ इसी डिवाइस पर है।', '{#} designs are only on this device.': '{} डिज़ाइन सिर्फ़ इसी डिवाइस पर हैं।', 'Put in account': 'अकाउंट में रखें',
    'This design uses your own 3D files. They stay on this device. Another device shows a plain stand-in instead.': 'इस डिज़ाइन में आपकी अपनी 3D फ़ाइलें हैं। वे इसी डिवाइस पर रहती हैं। दूसरे डिवाइस पर उनकी जगह सादा आकार दिखेगा।', 'Sign out': 'साइन आउट', 'Your designs stay on this device after you sign out.': 'साइन आउट के बाद भी डिज़ाइन इस डिवाइस पर रहेंगे।', 'Remove them from this device. Choose this on a shared computer.': 'इन्हें इस डिवाइस से हटा दें। साझे कंप्यूटर पर यह चुनें।',
    'The server cannot be reached, so you are still signed in. Try again.': 'सर्वर से संपर्क नहीं हुआ, इसलिए आप अभी साइन इन हैं। फिर कोशिश करें।', 'Signed out': 'साइन आउट हो गए', 'Designs that are not in your account stay on this device: {=}.': 'जो डिज़ाइन अकाउंट में नहीं हैं, वे इस डिवाइस पर रहेंगे: {}।', 'Your designs were removed from this device.': 'आपके डिज़ाइन इस डिवाइस से हटा दिए।',
    'Change password': 'पासवर्ड बदलें', 'Password now': 'अभी का पासवर्ड', 'New password': 'नया पासवर्ड', 'Password changed': 'पासवर्ड बदल गया', 'Other devices were signed out.': 'बाकी डिवाइस साइन आउट हो गए।', 'Delete account': 'अकाउंट मिटाएं', 'This deletes your account and every design in it from this site. Designs on this device stay here. It cannot be undone.': 'इससे आपका अकाउंट और उसके सारे डिज़ाइन इस साइट से मिट जाएंगे। इस डिवाइस के डिज़ाइन रहेंगे। यह वापस नहीं हो सकता।',
    'Delete your account and the designs in it? This cannot be undone.': 'अकाउंट और उसके डिज़ाइन मिटाएं? यह वापस नहीं हो सकता।', 'Account deleted': 'अकाउंट मिट गया', 'The designs on this device are still here.': 'इस डिवाइस के डिज़ाइन यहीं हैं।', '{=} (other device)': '{} (दूसरा डिवाइस)', 'Newer version opened': 'नया वर्शन खुल गया', 'This design was changed on another device.': 'यह डिज़ाइन दूसरे डिवाइस पर बदला गया था।', 'Two versions kept': 'दोनों वर्शन रख लिए',
    '“{=}” was also changed on another device. That version is now “{=}”.': '“{}” दूसरे डिवाइस पर भी बदला गया था। वह वर्शन अब “{}” है।', 'Design kept in your account': 'डिज़ाइन अकाउंट में रहने दिया', '“{=}” was changed on another device after you last had it here.': '“{}” को बाद में दूसरे डिवाइस पर बदला गया था।', '{#} design removed here': '{} डिज़ाइन यहां से हटा', '{#} designs removed here': '{} डिज़ाइन यहां से हटे', 'You deleted it on another device.': 'आपने इसे दूसरे डिवाइस पर मिटाया था।',
    'Have designs in your account?': 'अकाउंट में डिज़ाइन हैं?', 'In your account, not on this device': 'अकाउंट में हैं, इस डिवाइस पर नहीं', 'Open': 'खोलें', 'Open {=}': '{} खोलें', 'Delete {=} from your account': '{} को अकाउंट से मिटाएं', 'Delete “{=}” from your account? This cannot be undone.': '“{}” को अकाउंट से मिटाएं? यह वापस नहीं हो सकता।', 'It is also deleted from your account.': 'यह आपके अकाउंट से भी मिट जाएगा।', 'It was deleted on another device.': 'यह दूसरे डिवाइस पर मिटा दिया गया।',
    'In your account': 'आपके अकाउंट में', 'In your account, without your own 3D files': 'अकाउंट में, आपकी 3D फ़ाइलों के बिना', 'Only on this device': 'सिर्फ़ इसी डिवाइस पर', 'From another account, only on this device': 'दूसरे अकाउंट का, सिर्फ़ इसी डिवाइस पर', 'Waiting to go to your account': 'अकाउंट में जाने का इंतज़ार', 'Deleted from your account, still on this device': 'अकाउंट से मिटा, इस डिवाइस पर है', 'Designs are saved in this browser first, then copied to your account.': 'डिज़ाइन पहले इस ब्राउज़र में सेव होते हैं, फिर अकाउंट में जाते हैं।',
    'The name or the password is not right': 'नाम या पासवर्ड सही नहीं है', 'Use 3 to 40 letters, digits, dots or dashes for the name, or an email address': 'नाम में 3 से 40 अक्षर, अंक, डॉट या डैश रखें, या ईमेल लिखें', 'Use at least 8 characters for the password': 'पासवर्ड में कम से कम 8 अक्षर रखें', 'Keep the password under 200 characters': 'पासवर्ड 200 अक्षर से छोटा रखें', 'The password has a character that cannot be used': 'पासवर्ड में ऐसा अक्षर है जो नहीं चलता', 'That name is taken. Choose another one.': 'यह नाम लिया जा चुका है। दूसरा चुनें।', 'New accounts are switched off on this site': 'इस साइट पर नए अकाउंट बंद हैं',
    'Too many new accounts from here. Try again in an hour.': 'यहां से बहुत नए अकाउंट बने। एक घंटे बाद कोशिश करें।', 'Too many tries. Wait 5 minutes and try again.': 'बहुत बार कोशिश की। 5 मिनट रुककर फिर करें।', 'Accounts need a secure connection (https). Ask the person who runs this site to turn it on.': 'अकाउंट के लिए सुरक्षित कनेक्शन (https) चाहिए। साइट चलाने वाले से इसे चालू करने को कहें।', 'The password is not right': 'पासवर्ड सही नहीं है', 'Sign in again': 'फिर से साइन इन करें', 'This request came from another website': 'यह अनुरोध किसी दूसरी वेबसाइट से आया',
    'This design is not in your account': 'यह डिज़ाइन आपके अकाउंट में नहीं है', 'This design was changed somewhere else': 'यह डिज़ाइन कहीं और बदला गया', 'This is not a design': 'यह डिज़ाइन नहीं है', 'This design is too big for the account': 'यह डिज़ाइन अकाउंट के लिए बहुत बड़ा है', 'The design has a wrong id': 'डिज़ाइन की पहचान गलत है', 'Your account is full: it holds {#} designs. Delete one you do not need.': 'अकाउंट भर गया: इसमें {} डिज़ाइन आते हैं। कोई बेकार डिज़ाइन मिटाएं।'
  },

  serverMessages: {
    'Not found': 'नहीं मिला', 'The request is too large': 'यह बहुत बड़ा है', 'Too many requests. Wait a minute and try again.': 'बहुत बार भेज दिया। एक मिनट रुककर कोशिश करें।', 'The request is not valid JSON': 'भेजा गया डेटा सही नहीं है', 'Something went wrong on the server': 'सर्वर में कुछ गड़बड़ हुई', 'Prompt is required': 'पहले कुछ लिखें', 'Keep the prompt under {#} letters': '{} अक्षरों से कम लिखें',
    'Another model is being made. Try again in a few minutes.': 'एक और मॉडल बन रहा है। कुछ मिनट बाद कोशिश करें।', 'The 3D service is not available now. Try again later.': '3D सर्विस अभी नहीं चल रही। बाद में कोशिश करें।', 'Set GROQ_API_KEY on the server instead': 'यह key सर्वर पर डालनी होगी', 'This does not look like a Groq key': 'यह Groq key नहीं लगती', 'Key saved': 'key सेव हो गई'
  },

  // Kinds, sizes and notes of the items: furniture-*.js
  kinds: {
    'Single seat': '1 सीट', '{#} seat': '{} सीट', '{#} seats': '{} सीट', '{#} people': '{} लोग', '{#} inch': '{} इंच', '{#} cm': '{} सेमी',
    '{#} ft wide': '{} फ़ीट चौड़ा', '{#} doors': '{} दरवाज़े', '{#} drawers': '{} दराज', '{#} chairs': '{} कुर्सियां', '{#} guests': '{} मेहमान', '{#} blocks wide': '{} ब्लॉक चौड़ा',
    '{#} rope': '{} रस्सी', '{#} ropes': '{} रस्सियां', 'Dining, padded': 'डाइनिंग, गद्देदार', 'Dining, high back': 'डाइनिंग, ऊंची पीठ', 'Dining, wooden': 'डाइनिंग, लकड़ी की', 'Dining, rectangular': 'डाइनिंग, लंबी',
    'Dining, round': 'डाइनिंग, गोल', 'Dining, oval': 'डाइनिंग, अंडाकार', 'Dining, square': 'डाइनिंग, चौकोर', 'Dining, extending': 'डाइनिंग, बढ़ने वाली', 'Dining, glass top': 'डाइनिंग, कांच की', 'Dining, marble top': 'डाइनिंग, मार्बल की',
    'Coffee, wood and metal': 'सेंटर, लकड़ी और मेटल', 'Coffee, two round': 'सेंटर, दो गोल', 'Coffee, glass': 'सेंटर, कांच की', 'Coffee, marble top': 'सेंटर, मार्बल की', 'Coffee, with drawers': 'सेंटर, दराज वाली', 'Side': 'साइड',
    'Study': 'स्टडी', 'Study, 3 drawers': 'स्टडी, 3 दराज', 'With screens': 'स्क्रीन वाला', 'Round meeting': 'गोल मीटिंग', 'Conference': 'कॉन्फ़्रेंस', 'Banquet, 8 chairs': 'बैंक्वेट, 8 कुर्सियां',
    'Banquet, round': 'बैंक्वेट, गोल', 'Banquet, long': 'बैंक्वेट, लंबी', 'Banquet, stackable': 'बैंक्वेट, एक पर एक रखने वाली', 'Cocktail, high': 'कॉकटेल, ऊंची', 'Console': 'कंसोल', 'Bench': 'बेंच',
    'Counter': 'काउंटर', 'Dressing table': 'ड्रेसिंग टेबल', 'On a unit': 'यूनिट पर', 'On the wall': 'दीवार पर', 'On a floor stand': 'फ़र्श के स्टैंड पर', 'On a stand': 'स्टैंड पर',
    'On an easel': 'ईज़ल पर', 'On a table': 'टेबल पर', 'On the floor': 'फ़र्श पर', 'Padded headboard': 'गद्देदार सिरहाना', 'Single, padded headboard': 'सिंगल, गद्देदार सिरहाना', 'King': 'किंग',
    'Queen': 'क्वीन', 'Double': 'डबल', 'Single': 'सिंगल', 'Panel': 'पैनल', 'Tufted': 'बटन वाला', 'Four poster': 'चार खंभे',
    'Platform': 'प्लेटफ़ॉर्म', 'Bunk': 'बंक', 'Low wooden': 'नीचा, लकड़ी का', 'Fan': 'पंखा', 'Ring': 'रिंग', 'Bar': 'बार',
    'Fig': 'फ़िग', 'Monstera': 'मॉन्स्टेरा', 'Shelves': 'शेल्फ़', 'Flower ring': 'फूलों की रिंग', 'Panel door': 'पैनल वाला', 'Flat': 'सादा',
    'Glass': 'कांच', 'Sliding': 'स्लाइडिंग', 'Carved, haveli': 'नक्काशीदार, हवेली जैसा', 'With curtains': 'पर्दे के साथ', 'With a blind': 'ब्लाइंड के साथ', 'No curtain': 'बिना पर्दे',
    'Large glass': 'बड़ा कांच', 'Casement': 'पल्ले वाली', 'Arched': 'मेहराब वाली', 'French, to the floor': 'फ़्रेंच, फ़र्श तक', 'Bay with seat': 'बैठने वाली बे', 'Louvred': 'झिलमिली वाली',
    'Standard': 'सामान्य', 'Small': 'छोटा', 'Large': 'बड़ा', 'Royal': 'रॉयल', 'L shape, left': 'एल शेप, बाएं', 'L shape, right': 'एल शेप, दाएं',
    'Lounger, left': 'लाउंजर, बाएं', 'Lounger, right': 'लाउंजर, दाएं', 'U shape': 'यू शेप', 'Chesterfield': 'चेस्टरफ़ील्ड', 'Modular': 'मॉड्यूलर', 'Curved': 'गोलाई वाला',
    'Wooden, Indian': 'लकड़ी का, भारतीय', 'Floor seating (baithak)': 'ज़मीन वाली बैठक', 'Wedding, winged': 'शादी का, पंखों वाला', 'Wedding, shell back': 'शादी का, सीप जैसा', 'Wedding, carved': 'शादी का, नक्काशी वाला', 'Cane': 'बेंत की',
    'Folding': 'फ़ोल्डिंग', 'Louis, clear': 'लुई, पारदर्शी', 'Louis, padded': 'लुई, गद्देदार', 'Throne': 'सिंहासन', 'Thrones, pair': 'सिंहासन, जोड़ी', 'Wing': 'विंग',
    'Tub': 'टब', 'Lounge with footstool': 'आराम कुर्सी, पैर-स्टूल के साथ', 'Rocking': 'झूलने वाली', 'Swing (jhoola)': 'झूला', 'Hanging basket': 'लटकता झूला', 'Closed, 6 seats': 'बंद, 6 सीट',
    'One leaf, 8 seats': 'एक पट्टा जोड़कर, 8 सीट', 'Two leaves, 10 seats': 'दो पट्टे जोड़कर, 10 सीट', 'Round': 'गोल', 'Oval': 'अंडाकार', 'Square': 'चौकोर', 'With cover': 'कवर के साथ',
    'No cover': 'बिना कवर', 'Skirted, with steps': 'झालर और सीढ़ियों वाला', 'Two levels': 'दो लेवल', 'Ramp': 'रैंप', 'Truss': 'ट्रस', 'beams on': 'बीम चालू',
    'beams off': 'बीम बंद', 'Beam on': 'बीम चालू', 'Beam off': 'बीम बंद', 'Moving head': 'मूविंग हेड', 'Stack with bass': 'बेस के साथ', 'Podium': 'पोडियम',
    'Wooden pillars': 'लकड़ी के खंभे', 'Dome': 'गुंबद', 'Modern frame': 'मॉडर्न फ़्रेम', 'Cloth': 'कपड़ा', 'Balloons': 'गुब्बारे', 'Marigold strings': 'गेंदे की लड़ियां',
    'Palace': 'महल', 'Tall vase': 'ऊंचा फूलदान', 'Candles': 'कैंडल', 'Pillar': 'खंभा', 'Metal stand': 'मेटल स्टैंड', 'Urli': 'उरली',
    'Brass lamp': 'पीतल का दीपक', 'Three tiers': 'तीन मंज़िल', 'Carpet runner': 'कारपेट', 'Buffet stall': 'बुफ़े स्टॉल', 'Chaat cart': 'चाट का ठेला', 'The whole rectangle counts as taken, also the open part.': 'पूरा चौकोर हिस्सा भरा माना जाता है, खुली जगह भी।',
    'The square around the bed counts as taken.': 'बेड के चारों ओर का चौकोर हिस्सा भरा माना जाता है।'
  },

  // The buttons beside an item, its panel and the walls: itemtools.js, studio.js
  itemTools: {
    'Turn': 'घुमाएं', 'Type': 'प्रकार', 'Colour': 'रंग', 'Second colour': 'दूसरा रंग', 'Frame': 'फ़्रेम', 'Bed frame': 'बेड का फ़्रेम',
    'Legs': 'पाए', 'Legs and frame': 'पाए और फ़्रेम', 'Brand': 'ब्रांड', 'Quarter turn': '90° घुमाएं', 'Turn around': 'उल्टा घुमाएं', 'Turn left a little': 'थोड़ा बाएं घुमाएं',
    'Turn right a little': 'थोड़ा दाएं घुमाएं', 'Turn left. Hold for a quarter turn': 'बाएं घुमाएं। 90° के लिए दबाए रखें', 'Turn right. Hold for a quarter turn': 'दाएं घुमाएं। 90° के लिए दबाए रखें', 'Drag to turn': 'घुमाने के लिए खींचें', 'Drag to turn, or use the arrow keys': 'घुमाने के लिए खींचें, या ऐरो बटन दबाएं', 'Angle in degrees': 'कोण, डिग्री में',
    'Depth': 'गहराई', '{} in feet': '{}, फ़ीट में', '{} in metres': '{}, मीटर में', 'smaller': 'छोटा करें', 'bigger': 'बड़ा करें', 'Usual size': 'सामान्य साइज़',
    'No brand': 'कोई ब्रांड नहीं', 'Another brand': 'दूसरा ब्रांड', 'Name of the brand': 'ब्रांड का नाम', 'Selected wall': 'चुनी हुई दीवार', 'Which walls': 'कौन सी दीवारें', 'Back wall': 'पीछे की दीवार',
    'Front wall': 'आगे की दीवार', 'Left wall': 'बाईं दीवार', 'Right wall': 'दाईं दीवार', 'Corner wall': 'कोने की दीवार', 'This wall': 'यह दीवार', 'All walls': 'सारी दीवारें',
    'Single walls': 'अलग-अलग दीवारें', 'colour or finish changed': 'रंग या फ़िनिश बदली', 'size or style changed': 'साइज़ या स्टाइल बदला', 'second colour changed': 'दूसरा रंग बदला', 'Match the furniture': 'फ़र्नीचर से मिलाएं', 'Picks a wall colour that goes with the room. Press again for another one': 'कमरे से मेल खाता दीवार का रंग चुनता है। दूसरे रंग के लिए फिर दबाएं',
    'Walls matched': 'दीवारों का रंग मिलाया', 'Press again for another colour.': 'दूसरे रंग के लिए फिर दबाएं।', 'Finish': 'फ़िनिश', 'Paint': 'पेंट', 'Texture': 'टेक्सचर', 'Panelling': 'पैनलिंग',
    'Brick': 'ईंट', 'Wallpaper': 'वॉलपेपर', 'Stripes': 'धारियां', 'Damask': 'दमस्क डिज़ाइन', 'Leaves': 'पत्तियां', 'Geometric': 'ज्यामितीय डिज़ाइन',
    'Not on offer': 'अभी उपलब्ध नहीं', '{} is switched off in the company’s list.': '{} कंपनी की लिस्ट में बंद है।', 'Company prices': 'कंपनी के रेट', 'Company': 'कंपनी', 'Company price': 'कंपनी का रेट', 'Your rate list': 'आपकी रेट लिस्ट',
    'Sample price': 'नमूना रेट', 'your rate': 'आपका रेट', 'All prices are company prices from {=}.': 'सारे रेट {} के हैं।', '{} is locked': '{} लॉक है', '{}: changed to {}': '{}: {} में बदला', '{}: changed to {}, {}': '{}: {} में बदला, {}', 'turned {#}°': '{}° घुमाया', 'turned': 'घुमाया',
    'brand {=}': 'ब्रांड {}', 'different sizes': 'अलग-अलग साइज़'
  },

  // Requests about one item, and the questions back: commands.js
  itemRequests: {
    'Which {}?': 'कौन सा {}?', 'Cancel': 'रहने दें', 'Cancelled': 'रहने दिया', 'Click the item first, or say its name': 'पहले सामान पर क्लिक करें, या उसका नाम लिखें', 'There are only {#} here': 'यहां सिर्फ़ {} हैं', 'The {} is locked; unlock it first': '{} लॉक है; पहले लॉक खोलें',
    'The {} is already like that': '{} पहले से ऐसा ही है', 'The {} is already the largest size': '{} पहले से सबसे बड़े साइज़ में है', 'The {} is already the smallest size': '{} पहले से सबसे छोटे साइज़ में है', 'The size of the {} is fixed': '{} का साइज़ नहीं बदलता', 'The {} does not come in {}. Sizes: {}': '{} {} में नहीं आता। साइज़: {}', 'The {} does not come in {}. It has one size': '{} {} में नहीं आता। इसका एक ही साइज़ है',
    'It does not come in {}. Sizes: {}': 'यह {} में नहीं आता। साइज़: {}', 'There is no {} for the {}. Kinds: {}': '{2} में {1} नहीं है। प्रकार: {3}', 'There is no {} in the list': 'लिस्ट में {} नहीं है', 'The {} has one colour': '{} का एक ही रंग है', '{}: nothing to change': '{}: बदलने को कुछ नहीं', '{#} changed. {}': '{} बदले। {}',
    '{} (as far as this model allows)': '{} (इस मॉडल में जितना हो सकता है)', '{}. It overlaps {} now': '{}। अब यह {} से टकरा रहा है', 'It overlaps {} now': 'अब यह {} से टकरा रहा है', '{} (no free space, so it overlaps)': '{} (खाली जगह नहीं है, इसलिए टकरा रहा है)', '{} (drag it to its place)': '{} (खींचकर सही जगह रखें)', 'Copied {#} {}': 'कॉपी किया: {} {}',
    'Your own 3D file can only be turned and moved': 'आपकी अपनी 3D फ़ाइल सिर्फ़ घुमाई और खिसकाई जा सकती है', 'This is your own 3D file; it has no price here': 'यह आपकी अपनी 3D फ़ाइल है; यहां इसका रेट नहीं है', 'The wall is already like that': 'दीवार पहले से ऐसी ही है', 'The walls already go with the furniture': 'दीवारें पहले से फ़र्नीचर से मेल खाती हैं', 'That wall finish is not in the list: {}': 'दीवार की यह फ़िनिश लिस्ट में नहीं है: {}', '{}: {#} each, {#} here (sample price)': '{}: एक का {}, यहां {} हैं (नमूना रेट)',
    '{}: {#} each, {#} here (your rate list)': '{}: एक का {}, यहां {} हैं (आपकी रेट लिस्ट)', '{}: {#} each, {#} here (company price)': '{}: एक का {}, यहां {} हैं (कंपनी का रेट)', '{}: {#} (sample price)': '{}: {} (नमूना रेट)', '{}: {#} (your rate list)': '{}: {} (आपकी रेट लिस्ट)', '{}: {#} (company price)': '{}: {} (कंपनी का रेट)', '{}: no price': '{}: कोई रेट नहीं',
    '{}: {#} each, {#} for {#}': '{1}: एक का {2}, {4} का {3}', 'There is no price for {} in this design': 'इस डिज़ाइन में {} का रेट नहीं है', 'The room is {#}, {#} high': 'कमरा {} है, ऊंचाई {}', 'Kinds: {} and {#} more': 'प्रकार: {} और {} और', 'Kinds: {}': 'प्रकार: {}', 'Sizes: {}': 'साइज़: {}',
    'Brands: {=}': 'ब्रांड: {}', 'Yes. {} ({}) fits': 'हां। {} ({}) आ जाएगा', 'Yes. {} ({}) fits where the {} is now': 'हां। {} ({}) वहीं आ जाएगा जहां अभी {} है', 'Yes. {} ({}) fits, but not in the same place': 'हां। {} ({}) आ जाएगा, पर उसी जगह नहीं', 'No. {} is {#} high and the room {#}': 'नहीं। {} की ऊंचाई {} है और कमरे की {}', 'No. {} is {}, larger than the room': 'नहीं। {} {} का है, कमरे से बड़ा',
    'No free place for it. {} is {}': 'इसके लिए खाली जगह नहीं। {} {} का है'
  },

  // Asking the company for a quote: enquiry.js
  enquiry: {
    'Like this design?': 'यह डिज़ाइन पसंद आया?', 'Ask for a quote': 'कोटेशन मांगें', 'Your design goes with this request, so the company can work out the price. The total you see here is not a binding offer.': 'आपका डिज़ाइन साथ जाएगा, ताकि कंपनी सही रेट बता सके। यहां दिख रहा कुल पक्का ऑफ़र नहीं है।', 'Your name': 'आपका नाम', 'Phone': 'फ़ोन', 'Email': 'ईमेल',
    'Kind of event': 'किस तरह का इवेंट', 'Choose': 'चुनें', 'Wedding': 'शादी', 'Engagement': 'सगाई', 'Reception': 'रिसेप्शन', 'Birthday': 'जन्मदिन',
    'Company event': 'कंपनी का इवेंट', 'Exhibition': 'प्रदर्शनी', 'Something else': 'कुछ और', 'Event date': 'इवेंट की तारीख', 'Guests': 'मेहमान', 'City': 'शहर',
    'What is important to you?': 'आपके लिए क्या ज़रूरी है?', '{} (optional)': '{} (ज़रूरी नहीं)', '{=} may keep these details and this design and contact me about my event.': '{} यह जानकारी और डिज़ाइन रख सकती है और मेरे इवेंट के बारे में मुझसे संपर्क कर सकती है।', 'Send': 'भेजें', 'Please tick the box, so the company may contact you': 'पहले बॉक्स पर टिक करें, ताकि कंपनी आपसे संपर्क कर सके', '{} is needed': '{} ज़रूरी है',
    'Your request and your design were sent. The company will contact you.': 'आपकी मांग और डिज़ाइन भेज दिया। कंपनी आपसे संपर्क करेगी।', 'The server cannot be reached. Try again.': 'सर्वर से संपर्क नहीं हुआ। फिर कोशिश करें।', 'The server could not do this. Try again.': 'सर्वर यह नहीं कर पाया। फिर कोशिश करें।', 'Company app': 'कंपनी ऐप', 'Save design in an enquiry or event': 'डिज़ाइन को पूछताछ या इवेंट में सेव करें', 'Save design in the enquiry': 'डिज़ाइन को पूछताछ में सेव करें',
    'Save design in the event': 'डिज़ाइन को इवेंट में सेव करें', 'Save it somewhere else': 'कहीं और सेव करें', 'Open the company app': 'कंपनी ऐप खोलें', 'Where does this design belong?': 'यह डिज़ाइन किसका है?', 'Enquiries': 'पूछताछ', 'Events': 'इवेंट',
    'Has a design': 'डिज़ाइन है', 'No design yet': 'अभी डिज़ाइन नहीं है', 'There are no open enquiries or events in the company app yet.': 'कंपनी ऐप में अभी कोई खुली पूछताछ या इवेंट नहीं है।', 'Could not open the list': 'लिस्ट नहीं खुली', 'Design saved': 'डिज़ाइन सेव हो गया', 'It is in the company app now.': 'यह अब कंपनी ऐप में है।',
    'Design not saved': 'डिज़ाइन सेव नहीं हुआ', 'Somebody else saved a newer design there. Replace it with yours?': 'वहां किसी और ने नया डिज़ाइन सेव किया है। उसकी जगह अपना रखें?', 'There is a design here already. Replace it with the open one?': 'यहां पहले से एक डिज़ाइन है। उसकी जगह खुला डिज़ाइन रखें?'
  },

  // The start page and the custom house: start.js
  startPage: {
    'Start page': 'शुरू का पेज', 'Back to the design': 'डिज़ाइन पर वापस', 'See it in 3D before you spend on it': 'खर्च करने से पहले 3D में देखें', 'Choose a space. Move, turn and recolour everything in it, with the total cost always in view.': 'जगह चुनें। उसमें हर चीज़ खिसकाएं, घुमाएं, रंग बदलें; कुल खर्च हमेशा सामने रहेगा।', 'Go on where you stopped': 'जहां छोड़ा था वहीं से शुरू करें', 'All designs': 'सारे डिज़ाइन',
    '{#} rooms, {}': '{} कमरे, {}', '{#} room, {}': '{} कमरा, {}', 'Weddings, receptions, conferences. Tables, stage, flowers and lights for your guests.': 'शादी, रिसेप्शन, कॉन्फ़्रेंस। आपके मेहमानों के लिए टेबल, स्टेज, फूल और लाइट।', 'Tables, stage, flowers and lights for your guests': 'आपके मेहमानों के लिए टेबल, स्टेज, फूल और लाइट', 'Event venue plan': 'इवेंट की जगह का नक्शा', 'From the drawing of a hall or lawn': 'हॉल या लॉन के नक्शे से',
    'Home': 'घर', 'A whole home, or one room': 'पूरा घर या एक कमरा', 'Custom house': 'अपना घर', 'Choose the rooms, 1 to 4 BHK': 'कमरे चुनें, 1 से 4 BHK', 'Work': 'काम की जगह', 'Offices, cafes and any other room': 'ऑफ़िस, कैफ़े और बाकी कमरे',
    'All choices': 'सारे विकल्प', 'Choose the rooms': 'कमरे चुनें', 'The plan is drawn as you go, and becomes a home in 3D that you can change.': 'नक्शा साथ-साथ बनता है, और फिर 3D में घर बन जाता है जिसे आप बदल सकते हैं।', 'Size of the home': 'घर का साइज़', '{#} BHK': '{} BHK', 'Bedrooms': 'बेडरूम',
    'Bathrooms': 'बाथरूम', 'Balconies': 'बालकनी', 'Fewer': 'कम करें', 'More': 'बढ़ाएं', 'Change the room sizes': 'कमरों का साइज़ बदलें', 'Width and length. The rooms are fitted into one rectangle: they keep their area, but their shape can change.': 'चौड़ाई और लंबाई। सारे कमरे एक आयत में बैठाए जाते हैं: एरिया वही रहता है, पर आकार बदल सकता है।',
    'In the plan {#}': 'नक्शे में {}', '{}, width in feet': '{}, चौड़ाई फ़ीट में', '{}, length in feet': '{}, लंबाई फ़ीट में', '{}, width in metres': '{}, चौड़ाई मीटर में', '{}, length in metres': '{}, लंबाई मीटर में', 'Window': 'खिड़की',
    '{#} carpet area': '{} कारपेट एरिया', 'Floor plan of the home, {#}': 'घर का नक्शा, {}', 'Name': 'नाम', 'Add basic furniture': 'ज़रूरी फ़र्नीचर लगाएं', 'Make it 3D': '3D बनाएं', 'The home could not be made. Change a size and try again.': 'घर नहीं बन पाया। कोई साइज़ बदलकर फिर कोशिश करें।',
    'Master bedroom': 'मास्टर बेडरूम', 'Bedroom {#}': 'बेडरूम {}', 'Bath {#}': 'बाथरूम {}', 'Balcony': 'बालकनी', 'Balcony {#}': 'बालकनी {}', 'Passage': 'गलियारा',
    'My {#} BHK home': 'मेरा {} BHK घर'
  },

  // Sizes of a plan that could not be read: planask.js, planscreen.js
  planSizes: {
    'Sizes are a guess': 'साइज़ अंदाज़े से हैं', 'No size was found': 'कोई साइज़ नहीं मिला', 'Set all sizes': 'सारे साइज़ लगाएं', 'Measure something else': 'कुछ और नापें', 'Which room': 'कौन सा कमरा', 'One side': 'एक तरफ़',
    'Other side': 'दूसरी तरफ़', 'Sizes of the plan': 'नक्शे के साइज़', 'Do you know the size of any one room?': 'क्या आपको किसी एक कमरे का साइज़ पता है?', 'Total size of the house or plot': 'पूरे घर या प्लॉट का साइज़', 'Feet or metres: 17\'6, 17.6 or 5.3 m': 'फ़ीट या मीटर: 17\'6, 17.6 या 5.3 m', 'Tell the size of one room and all others follow.': 'एक कमरे का साइज़ बताएं, बाकी अपने आप आ जाएंगे।',
    'Fill in both sides.': 'दोनों तरफ़ भरें।', 'No size could be read. From the doors and walls the home is about {#}. It may be up to {#} percent larger or smaller. You can go on with this.': 'कोई साइज़ पढ़ा नहीं गया। दरवाज़ों और दीवारों से घर करीब {} का लगता है। यह {} प्रतिशत तक छोटा या बड़ा हो सकता है। आप इसी से आगे बढ़ सकते हैं।', 'From the size you gave for {=}.': 'आपके बताए {} के साइज़ से।', 'From the total size you gave.': 'आपके बताए कुल साइज़ से।', 'From the length you measured.': 'आपकी नापी हुई लंबाई से।', 'From the lengths printed in the plan.': 'नक्शे में लिखी लंबाई से।',
    'From the size printed in {=}.': '{} में लिखे साइज़ से।', 'From the sizes printed in {#} rooms.': '{} कमरों में लिखे साइज़ से।', 'From the sizes printed in the plan.': 'नक्शे में लिखे साइज़ से।', 'Write both sides, for example 17\'6 and 11, or 5.3 m and 3.4 m.': 'दोनों तरफ़ लिखें, जैसे 17\'6 और 11, या 5.3 m और 3.4 m।', 'Write both sides, for example 25 and 45, or 7.6 m and 13.7 m.': 'दोनों तरफ़ लिखें, जैसे 25 और 45, या 7.6 m और 13.7 m।', 'These two numbers do not fit the shape of this room in the drawing. Check them, or choose another room.': 'ये दो नंबर नक्शे में इस कमरे के आकार से मेल नहीं खाते। इन्हें जांचें, या दूसरा कमरा चुनें।',
    'This does not fit the drawing. Give the size of one room instead.': 'यह नक्शे से मेल नहीं खाता। इसकी जगह किसी एक कमरे का साइज़ बताएं।', '“{=}” has no walls around it and is left out. Draw walls to make it a room.': '“{}” के चारों ओर दीवारें नहीं हैं, इसलिए इसे छोड़ दिया। कमरा बनाने के लिए दीवारें बनाएं।', 'The scale is not right: the home would be more than 100 m long.': 'माप सही नहीं है: घर 100 मी से ज़्यादा लंबा हो जाएगा।'
  },

  // Homes in the account, venues, photos of plans: home.js, planscreen.js, account.js
  venues: {
    'Designs and homes that are not in your account stay on this device: {#}.': 'जो डिज़ाइन और घर आपके खाते में नहीं हैं, वे इसी डिवाइस पर रहेंगे: {}।', 'Your designs and homes were removed from this device.': 'आपके डिज़ाइन और घर इस डिवाइस से हटा दिए।', 'Your designs and homes stay on this device after you sign out.': 'साइन आउट के बाद भी आपके डिज़ाइन और घर इसी डिवाइस पर रहेंगे।', 'Your homes go in with their rooms.': 'आपके घर अपने कमरों के साथ जाएंगे।', 'This deletes your account and every design and home in it from this site. What is on this device stays here. It cannot be undone.': 'इससे आपका खाता और उसके सारे डिज़ाइन और घर इस साइट से हट जाएंगे। इस डिवाइस पर जो है, वह रहेगा। यह वापस नहीं होगा।', '{#} home removed here': '{} घर यहां से हटाया',
    '{#} homes removed here': '{} घर यहां से हटाए', 'Opening the home': 'घर खुल रहा है', 'Home kept in your account': 'घर आपके खाते में है', 'Home, {#} room': 'घर, {} कमरा', 'Home, {#} rooms': 'घर, {} कमरे', 'This is not a home.': 'यह घर नहीं है।',
    'Delete “{=}” and the designs of its rooms from your account? This cannot be undone.': '“{}” और उसके कमरों के डिज़ाइन अपने खाते से हटाएं? यह वापस नहीं आएगा।', 'Your homes and venues': 'आपके घर और इवेंट की जगहें', 'It was deleted in another tab or on another device.': 'इसे दूसरे टैब या दूसरे डिवाइस पर हटा दिया गया।', 'All of it is also deleted from your account.': 'यह सब आपके खाते से भी हट जाएगा।', 'It is in your account and comes with the next update.': 'यह आपके खाते में है और अगले अपडेट के साथ आएगा।', 'Walking inside': 'अंदर चल रहे हैं',
    'Outside': 'बाहर', 'There are seats for {#} of {#} guests.': '{2} में से {1} मेहमानों के लिए सीटें हैं।', '{#} slanted wall of the plan is not built here.': 'नक्शे की {} तिरछी दीवार यहां नहीं बनी।', '{#} slanted walls of the plan are not built here.': 'नक्शे की {} तिरछी दीवारें यहां नहीं बनीं।', 'Set again for the new number of guests.': 'मेहमानों की नई गिनती के हिसाब से फिर लगाया।', 'The number of guests changed. Your own arrangement was kept.': 'मेहमानों की गिनती बदली। आपका अपना इंतज़ाम वैसा ही रखा।',
    'Event venue': 'इवेंट की जगह', 'What the plan is of': 'नक्शा किसका है', 'Event hall': 'इवेंट हॉल', 'Name of the venue': 'जगह का नाम', 'Add stage, tables and furniture': 'स्टेज, टेबल और फ़र्नीचर लगाएं', 'Building the venue': 'जगह बन रही है',
    'Update the venue': 'जगह अपडेट करें', 'My venue': 'मेरी इवेंट की जगह', 'Straighten photo': 'फ़ोटो सीधी करें', 'Straighten the photo': 'फ़ोटो सीधी करें', 'Straightening the photo': 'फ़ोटो सीधी हो रही है', 'Straighten': 'सीधी करें',
    'Use it as it is': 'ऐसे ही इस्तेमाल करें', 'Put the corners on the corners of the paper': 'कोनों को काग़ज़ के कोनों पर रखें', 'The photo is then made straight, as if taken from above. The outer corners of the building work too.': 'फिर फ़ोटो सीधी हो जाती है, जैसे ऊपर से ली हो। इमारत के बाहरी कोने भी चलेंगे।', 'The four corners must go around the plan in order.': 'चारों कोने नक्शे के चारों ओर सही क्रम में होने चाहिए।', 'The photo could not be read. Try another one, taken from straight above.': 'फ़ोटो पढ़ी नहीं गई। ठीक ऊपर से ली हुई दूसरी फ़ोटो लगाएं।', 'Top left corner. Move it with the arrow keys.': 'ऊपर बायां कोना। ऐरो बटन से खिसकाएं।',
    'Top right corner. Move it with the arrow keys.': 'ऊपर दायां कोना। ऐरो बटन से खिसकाएं।', 'Bottom right corner. Move it with the arrow keys.': 'नीचे दायां कोना। ऐरो बटन से खिसकाएं।', 'Bottom left corner. Move it with the arrow keys.': 'नीचे बायां कोना। ऐरो बटन से खिसकाएं।', 'No room is an event hall. Choose “Event hall” for the room with the stage.': 'कोई कमरा इवेंट हॉल नहीं है। स्टेज वाले कमरे के लिए “इवेंट हॉल” चुनें।', '{#} slanted wall was seen but not read. The dashed line shows it. Only straight walls can be built.': '{} तिरछी दीवार दिखी पर पढ़ी नहीं गई। टूटी लाइन उसे दिखाती है। सिर्फ़ सीधी दीवारें बन सकती हैं।', '{#} slanted walls were seen but not read. The dashed lines show them. Only straight walls can be built.': '{} तिरछी दीवारें दिखीं पर पढ़ी नहीं गईं। टूटी लाइनें उन्हें दिखाती हैं। सिर्फ़ सीधी दीवारें बन सकती हैं।'
  }
};

// ------------------------------------------------------------- translating
// {#}: ₹12,400 · 6.5 m · 20 ft × 15 ft · 98% · $45/m²
const UNITS = { 'sq ft': 'वर्ग फ़ीट', ft: 'फ़ीट', 'm²': 'मी²', m: 'मी', lakh: 'लाख', crore: 'करोड़' };
const _unit = '(?:sq ft|ft|m²|m|lakh|crore)(?![a-z²])', _measure = `[+-]?[₹$]?\\d(?:[\\d.,\\s×x()%/+-]|${_unit})*(?<![\s.,])`;
const _isMeasure = new RegExp(`^${_measure}$`, 'i'), _units = new RegExp(_unit, 'gi');
const measureHindi = s => s.replace(_units, (u, at) => (/[\d\s/]/.test(s[at - 1] || '') ? (/\d/.test(s[at - 1]) ? ' ' : '') + UNITS[u.toLowerCase()] : u));

const MONTHS = ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'];
// "24 Dec, 5:45 pm" and "24 December 2026", as the app writes dates
function dateHindi(s) {
  const m = /^(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?: (\d{4}))?(?:,? (?:at )?(\d{1,2}):(\d\d)\s?([ap])m)?$/i.exec(s);
  if (!m) return null;
  const h = +m[4], part = m[6] && (m[6].toLowerCase() === 'a' ? (h === 12 || h < 4 ? 'रात' : 'सुबह') : h === 12 || h < 4 ? 'दोपहर' : h < 8 ? 'शाम' : 'रात');
  return `${m[1]} ${MONTHS['janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m[2].toLowerCase()) / 3]}${m[3] ? ` ${m[3]}` : ''}${part ? `, ${part} ${m[4]}:${m[5]}` : ''}`;
}

let _book = null; // { words: Map, patterns: [] }, made when Hindi is first needed
function hindiBook() {
  if (_book) return _book;
  const words = new Map(), patterns = [];
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  Object.values(HINDI).forEach(area => Object.entries(area).forEach(([en, hi]) => {
    const slots = en.match(/\{[#=]?\}/g);
    if (!slots) { words.set(en, hi); if (!words.has(en.toLowerCase())) words.set(en.toLowerCase(), hi); return; }
    const texts = en.split(/\{[#=]?\}/), re = texts.map((t, i) => esc(t) + (i < slots.length ? (slots[i] === '{#}' ? `(${_measure})` : '(.+?)') : '')).join('');
    let n = 0;
    patterns.push({ re: new RegExp(`^${re}$`, 'i'), slots, hi: hi.replace(/\{\}/g, () => `{${++n}}`), key: texts.reduce((a, b) => (b.length > a.length ? b : a)).toLowerCase(), size: texts.join('').length + slots.filter(s => s === '{#}').length });
  }));
  patterns.sort((a, b) => b.size - a.size); // the most exact one is tried first
  return (_book = { words, patterns });
}

// A 3D file the user named "chair" keeps that name
const ownName = s => sceneState.items.some(it => it.name && it.name.toLowerCase() === s.toLowerCase());

// Hindi for one text, or null. all: false when a part inside stayed English.
function findHindi(s, memo = new Map()) {
  if (!/[a-z]/i.test(s)) return { hi: s, all: true };
  if (memo.has(s)) return memo.get(s);
  memo.set(s, null);
  const { words, patterns } = hindiBook(), low = s.toLowerCase();
  const word = words.get(s) || words.get(low) || (/[^s]s$/.test(low) && words.get(low.slice(0, -1)));
  let got = word ? { hi: word, all: true } : null;
  if (!got && _isMeasure.test(s)) got = { hi: measureHindi(s), all: true };
  if (!got) { const d = dateHindi(s); if (d) got = { hi: d, all: true }; }
  let partly = null;
  if (!got && s.length < 600) {
    for (const p of patterns) {
      const m = low.includes(p.key) && p.re.exec(s);
      if (!m) continue;
      let all = true;
      const parts = m.slice(1).map((t, i) => {
        if (p.slots[i] === '{=}' || ownName(t)) return t;
        const r = findHindi(t.trim(), memo);
        if (!r || !r.all) all = false;
        return r ? r.hi : t;
      });
      const out = { hi: p.hi.replace(/\{(\d)\}/g, (_, n) => parts[n - 1]), all };
      if (all) { got = out; break; }
      partly = partly || out;
    }
  }
  // Several texts in one: "Undone, 12 tables", "Seats 12 • Ivory"
  if (!got && s.length < 600) {
    for (const m of s.matchAll(/, |; |\. | • | · |: /g)) {
      const a = findHindi(s.slice(0, m.index), memo);
      if (!a || !a.all) continue;
      const b = findHindi(s.slice(m.index + m[0].length), memo);
      if (b && b.all) { got = { hi: a.hi + (m[0] === '. ' ? '। ' : m[0]) + b.hi, all: true }; break; }
    }
  }
  if (!got && /[^.]\.$/.test(s)) { const r = findHindi(s.slice(0, -1), memo); if (r && r.all) got = { hi: `${r.hi}।`, all: true }; }
  got = got || partly;
  memo.set(s, got);
  return got;
}

let language = 'en';
// Any text in the language of the interface, line by line; for text that does not
// go through the page, such as the clipboard, a canvas or confirm().
function inLanguage(text) {
  if (language !== 'hi') return text;
  return String(text).split('\n').map(line => {
    const s = line.trim().replace(/\s+/g, ' '), r = s && /[a-z]/i.test(s) && findHindi(s);
    return r ? line.match(/^\s*/)[0] + r.hi + line.match(/\s*$/)[0] : line;
  }).join('\n');
}

// ---------------------------------------------------------------- the page
const LANG_ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
// Names and texts of the user, and what the language model wrote
const KEEP = '[data-no-translate], script, style, svg, #design-list .item-row-main > span:first-child, #print-sheet h1, #assembled-prompt-text, #hud-assembled-text';
const _texts = new WeakMap(), _attrs = new WeakMap(); // what we wrote: { en, hi }

function textToHindi(node) {
  const now = node.data, was = _texts.get(node);
  if ((was && was.hi === now) || !/[a-z]/i.test(now)) return;
  const s = now.trim().replace(/\s+/g, ' '), r = findHindi(s);
  if (!r || r.hi === s) { _texts.delete(node); return; }
  const hi = now.match(/^\s*/)[0] + r.hi + now.match(/\s*$/)[0];
  _texts.set(node, { en: now, hi });
  // An <option> without a value answers with its text, so pin that first
  const p = node.parentNode;
  if (p.nodeName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', s);
  node.data = hi;
}

function attrToHindi(node, name) {
  const now = node.getAttribute(name), all = _attrs.get(node) || {};
  if (!now || (all[name] && all[name].hi === now) || !/[a-z]/i.test(now)) return;
  const r = findHindi(now.trim());
  if (!r || r.hi === now) { delete all[name]; return; }
  all[name] = { en: now, hi: r.hi };
  _attrs.set(node, all);
  node.setAttribute(name, r.hi);
}

function textBack(node) { const was = _texts.get(node); if (was && was.hi === node.data) node.data = was.en; _texts.delete(node); }
function attrBack(node, name) { const was = (_attrs.get(node) || {})[name]; if (was && was.hi === node.getAttribute(name)) node.setAttribute(name, was.en); }

function walkPage(node, onText, onAttr) {
  if (node.nodeType === 3) { onText(node); return; }
  if (node.nodeType !== 1 || node.matches(KEEP)) return;
  LANG_ATTRS.forEach(a => { if (node.hasAttribute(a)) onAttr(node, a); });
  if (node.nodeName !== 'TEXTAREA') node.childNodes.forEach(c => walkPage(c, onText, onAttr));
}
const isKept = node => { const e = node.nodeType === 1 ? node : node.parentElement; return !e || !!e.closest(KEEP); };

function pageChanged(records) {
  records.forEach(r => {
    if (!r.target.isConnected || isKept(r.target)) return;
    if (r.type === 'childList') { if (r.target.nodeName !== 'TEXTAREA') r.addedNodes.forEach(n => { if (n.parentNode) walkPage(n, textToHindi, attrToHindi); }); } else if (r.type === 'attributes') attrToHindi(r.target, r.attributeName);
    else textToHindi(r.target);
  });
  _pageWatcher.takeRecords(); // our own changes
}

let _pageWatcher = null;
function setLanguage(lang) {
  const root = document.documentElement;
  language = lang === 'hi' ? 'hi' : 'en';
  root.lang = language;
  if (_pageWatcher) { _pageWatcher.disconnect(); _pageWatcher = null; }
  if (language === 'hi') {
    walkPage(root, textToHindi, attrToHindi);
    _pageWatcher = new MutationObserver(pageChanged);
    _pageWatcher.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: LANG_ATTRS });
  } else walkPage(root, textBack, attrBack);
  document.querySelectorAll('[data-lang]').forEach(b => { const on = b.dataset.lang === language; b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on)); });
}

// For developers, in the console: English still on the page while Hindi is on
function missingHindi(root = document.documentElement) {
  const out = new Set(), fine = /\b(?:PDF|PNG|JSON|AI|3D|LED|MB|INR|USD|Groq|API|key|gsk_|Ctrl|Shift|Del|Enter|Save as PDF|R|Z|Y|D|x|glb)\b|\.glb|#[0-9a-f]{6}/gi, names = listDesigns().map(d => d.name);
  const see = t => { if (/[a-z]{2}/i.test(names.reduce((x, n) => x.replace(n, ''), t).replace(fine, ''))) out.add(t.trim().replace(/\s+/g, ' ')); };
  walkPage(root, n => see(n.data), (n, a) => see(n.getAttribute(a)));
  return [...out];
}

Hooks.setup.push(() => {
  const pick = lang => { setLanguage(lang); store(() => localStorage.setItem('studio:lang', lang)); };
  const button = (lang, text) => el('button', { className: 'strat-btn', text, lang, 'data-lang': lang, on: { click: () => pick(lang) } });
  document.getElementById('mount-language').append(el('h2', { className: 'group-title', text: 'Language' }), el('div', { className: 'grid-2', role: 'group', 'aria-label': 'Language' }, button('en', 'English'), button('hi', 'हिन्दी')));
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('data-no-translate', ''));
  const ask = window.confirm;
  window.confirm = text => ask.call(window, inLanguage(text));
  setLanguage(store(() => localStorage.getItem('studio:lang'), null));
});

// ============================================================================
// TYPED HINDI
// Commands and searches in Devanagari become the Latin-letter words commands.js
// knows. Words not listed are spelled out by sound: "पर्दे" becomes "parde".
// ============================================================================
const DEVANAGARI = {
  एल: 'l', शेप: 'shape', शेप्ड: 'shaped',
  // doing
  जोड़ो: 'jodo', जोड़ें: 'jodo', जोड़: 'jod', जोड़ना: 'jodo', ऐड: 'add', लगाओ: 'lagao', लगाएं: 'lagao', लगाना: 'lagana', रखें: 'rakho', डालें: 'daalo', डालो: 'daalo', चाहिए: 'chahiye', चाहिये: 'chahiye', हटाओ: 'hatao', हटाएं: 'hatao', हटाना: 'hatana', निकालो: 'nikalo', निकाल: 'nikal', नहीं: 'nahi', मत: 'mat', बंद: 'band',
  करो: 'karo', करें: 'karo', कीजिए: 'karo', बनाओ: 'banao', बनाएं: 'banao', नया: 'naya', नई: 'nayi', खोलो: 'kholo', और: 'aur', फिट: 'fit', अंदर: 'andar', सस्ता: 'sasta', हिसाब: 'hisaab', कम: 'kam', बजट: 'budget', खर्च: 'kharcha', खर्चा: 'kharcha', वापस: 'wapas', अनडू: 'undo', रीडू: 'redo', में: 'mein', प्लीज: 'please', कृपया: 'please',
  // colours
  लाल: 'lal', हरा: 'hara', हरी: 'hari', हरे: 'hare', नीला: 'neela', नीली: 'neeli', नीले: 'neela', पीला: 'peela', पीली: 'peela', पीले: 'peela', सुनहरा: 'sunehra', सुनहरी: 'sunehra', सुनहरे: 'sunehra', काला: 'kala', काली: 'kali', काले: 'kala', सफेद: 'safed', गुलाबी: 'gulabi', नारंगी: 'narangi', केसरी: 'kesari', केसरिया: 'kesari', भूरा: 'bhura', भूरी: 'bhura', भूरे: 'bhura', जामुनी: 'jamuni', बैंगनी: 'jamuni', चांदी: 'chandi', हल्दी: 'haldi', स्लेटी: 'grey', आसमानी: 'light blue',
  रेड: 'red', ग्रीन: 'green', ब्लू: 'blue', येलो: 'yellow', ब्लैक: 'black', व्हाइट: 'white', वाइट: 'white', पिंक: 'pink', ऑरेंज: 'orange', पर्पल: 'purple', ब्राउन: 'brown', ग्रे: 'grey', क्रीम: 'cream', बेज: 'beige', आइवरी: 'ivory', मरून: 'maroon', गोल्ड: 'gold', गोल्डन: 'golden', सिल्वर: 'silver', नेवी: 'navy', रॉयल: 'royal', एमरल्ड: 'emerald', क्रिमसन: 'crimson',
  // hall
  टेबल: 'table', टेबलें: 'table', टेबलों: 'table', मेज: 'mez', मेजें: 'mez', मेजपोश: 'mezposh', टेबलक्लॉथ: 'tablecloth', कुर्सी: 'kursi', कुर्सियां: 'kursiyan', कुर्सियों: 'kursiyan', चेयर: 'chair', चेयर्स: 'chair', पर्दा: 'parda', परदा: 'parda', पर्दे: 'parde', परदे: 'parde', पर्दों: 'parde', परदों: 'parde', फूल: 'phool', फूलों: 'phoolon', स्टेज: 'stage', मंच: 'manch', मंडप: 'mandap', झूमर: 'jhumar', बुफे: 'buffet', रास्ता: 'aisle', गलियारा: 'aisle', हॉल: 'hall', शादी: 'shaadi', बैंक्वेट: 'banquet', मॉडर्न: 'modern', रिंग: 'ring', डिजाइन: 'design', फर्श: 'floor', लकड़ी: 'wood', अखरोट: 'walnut', गहरा: 'dark', गहरी: 'dark', गहरे: 'dark', मार्बल: 'marble', कारपेट: 'carpet', थीम: 'theme', बदलो: 'change', बदलें: 'change',
  // rooms, sizes, people, money
  कमरा: 'room', कमरे: 'room', रूम: 'room', ऑफिस: 'office', दफ्तर: 'office', बेडरूम: 'bedroom', लिविंग: 'living', ड्राइंग: 'drawing', बैठक: 'baithak', कैफे: 'cafe', रेस्टोरेंट: 'restaurant', कस्टम: 'custom', फीट: 'feet', फुट: 'feet', मीटर: 'metre', बाई: 'by', गुणा: 'x', लोग: 'log', लोगों: 'logon', मेहमान: 'mehmaan', मेहमानों: 'mehmaan', गेस्ट: 'guests', लाख: 'lakh', करोड़: 'crore', हजार: 'hazaar', रुपये: 'rupaye', रुपए: 'rupaye', रुपया: 'rupaye', डॉलर: 'dollar', हर: 'har', प्रति: 'prati',
  // items
  दीवार: 'diwar', दीवारें: 'diwar', दीवारों: 'diwar', सोफा: 'sofa', सोफे: 'sofa', पौधा: 'paudha', पौधे: 'paudha', प्लांट: 'plant', बेड: 'bed', पलंग: 'palang', बिस्तर: 'bistar', डबल: 'double', सिंगल: 'single', अलमारी: 'almari', वॉर्डरोब: 'wardrobe', कालीन: 'kaleen', गलीचा: 'kaleen', दरी: 'dari', रग: 'rug', पंखा: 'pankha', पंखे: 'pankha', लाइट: 'light', लाइटें: 'light', बत्ती: 'light', लैंप: 'lamp', लैम्प: 'lamp', फ्लोर: 'floor', दरवाजा: 'darwaza', दरवाजे: 'darwaza', खिड़की: 'khidki', खिड़कियां: 'khidki', मंदिर: 'mandir', शीशा: 'sheesha', आईना: 'aaina', तस्वीर: 'tasveer', पेंटिंग: 'painting', फोटो: 'photo', फ्रेम: 'frame', टीवी: 'tv', एसी: 'ac', फ्रिज: 'fridge', किचन: 'kitchen', रसोई: 'rasoi', काउंटर: 'counter', डेस्क: 'desk', स्टूल: 'stool', बार: 'bar', मूढ़ा: 'mudda', बेंच: 'bench', बुकशेल्फ: 'bookshelf', शेल्फ: 'shelf', डाइनिंग: 'dining', स्टडी: 'study', सेंटर: 'center', कॉफी: 'coffee', साइड: 'side', गोल: 'round', राउंड: 'round', मीटिंग: 'meeting', कॉन्फ्रेंस: 'conference', ड्रेसिंग: 'dressing', रिसेप्शन: 'reception', पार्टीशन: 'partition', फव्वारा: 'fawara', कंप्यूटर: 'computer', आर्मचेयर: 'armchair', यूनिट: 'unit', व्हाइटबोर्ड: 'whiteboard', छोटा: 'chota',
  // one item: its size, brand and direction, and the walls
  किंग: 'king', क्वीन: 'queen', साइज: 'size', इंच: 'inch', डिग्री: 'degree', सैमसंग: 'samsung', एलजी: 'lg', सोनी: 'sony', ब्रांड: 'brand', सामने: 'saamne', पीछे: 'peeche', वाली: 'wali', वाला: 'wala', वाले: 'wale', ईंट: 'eent', वॉलपेपर: 'wallpaper', दूसरा: 'doosra', पहला: 'pehla',
  // numbers; "दो" is also "give", see toLatin
  एक: 'ek', तीन: '3', चार: '4', पांच: '5', छह: '6', छः: '6', सात: '7', आठ: '8', नौ: '9', दस: '10', बारह: '12', पंद्रह: '15', बीस: '20', पच्चीस: '25', तीस: '30', चालीस: '40', पचास: '50', सौ: '100', डेढ़: '1.5', ढाई: '2.5'
};
const HELPING = /^(लगा|हटा|कर|जोड|रख|डाल|बना|निकाल|बदल|खोल|दे|करवा|लगवा)$/;

// Same letters however they were typed: with or without the dot, ँ or ं
const plainHindi = s => s.normalize('NFC').replace(/\u093c/g, '').replace(/ँ/g, 'ं').replace(/[०-९]/g, d => String(d.charCodeAt(0) - 0x966));

const SOUNDS = { क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'f', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 'sh', ष: 'sh', स: 's', ह: 'h', ळ: 'l' };
const VOWELS = { अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ऋ: 'ri', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऑ: 'o', ऍ: 'e', 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e', 'ं': 'n', 'ः': '' };
const spellOut = w => [...w].map((c, i) => (SOUNDS[c] ? SOUNDS[c] + (i + 1 < w.length && (SOUNDS[w[i + 1]] || w[i + 1] === 'ं') ? 'a' : '') : VOWELS[c] || '')).join('');

let _latinWords = null;
const _typed = new Map(); // Latin word -> as the user wrote it
function toLatin(text) {
  _typed.clear();
  if (!/[\u0900-\u097f]/.test(text)) return text;
  if (!_latinWords) _latinWords = new Map(Object.entries(DEVANAGARI).map(([k, v]) => [plainHindi(k), v]));
  const typed = text.normalize('NFC').split(/([\u0900-\u0963\u0970-\u097f]+)/);
  let before = '';
  const out = typed.map((part, i) => {
    if (i % 2 === 0) return plainHindi(part).replace(/।/g, '. ');
    const w = plainHindi(part), latin = w === 'दो' ? (HELPING.test(before) ? 'do' : '2') : _latinWords.get(w) || spellOut(w);
    before = w;
    _typed.set(latin, part);
    return latin;
  }).join('');
  return out.replace(/\b(\d+) 100\b/g, (_, n) => String(n * 100)).replace(/\bsadhe (\d+)\b/g, '$1.5')
    // commands.js knows "8 kursi har table", Hindi says "har table par 8 kursi"
    .replace(/\bhar (table|mez) (?:par|pe|mein) (\d+) (kursi\w*|chair)/g, '$2 $3 har $1');
}
// What was not understood is shown the way it was typed
const asTyped = text => text.replace(/[^\s,.]+/g, w => _typed.get(w) || w);

// The catalogue search looks here too, also when the company gave the item a name of its own
Object.entries(Furniture.ITEMS).forEach(([t, d]) => { d.hindi = plainHindi(`${HINDI.itemNames[typeof Master === 'undefined' ? d.name : Master.builtIn(t)] || ''} ${HINDI.itemGroups[d.group] || ''}`); });
