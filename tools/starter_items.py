#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""قائمة أصناف السوبر ماركت المقترحة (للموظفين فقط).
المصدر: نومبيو — متوسط أسعار محلات السوبر ماركت في مصر، تحديث 6 ديسمبر 2026
https://www.numbeo.com/grocery-prices/country_result.jsp?country=Egypt
+ صفحة أسعار الماركات (بيبسي 1.5 لتر) تحديث 16 نوفمبر 2026.
كل صف: الاسم، القسم، الوحدة، بالوزن؟، السعر، علامة مراجعة، ملاحظة، مصدر السعر، الصورة.
"""
import json

SRC = "نومبيو — متوسط محلات السوبر ماركت في مصر، 6/12/2026"
SRC_URL = "https://www.numbeo.com/grocery-prices/country_result.jsp?country=Egypt"
IMG = "assets/img/products/"

# (الاسم، القسم، الوحدة، بالوزن، السعر، مراجعة؟، ملاحظة، مصدر السعر الإنجليزي، صورة)
ITEMS = [
    # ---------- بقالة جافة ----------
    ("أرز مصري", "بقالة", "كيلو", True, 35, False, "", "Round / Medium Grain Rice per 1 kg", IMG + "200100001000.jpg"),
    ("أرز بسمتي", "بقالة", "كيلو", True, 161, True, "الأسعار بتفرق كتير حسب النوع — راجعها", "Basmati Rice per 1 kg", ""),
    ("مكرونة اسباجتي 400 جم", "بقالة", "باكت", False, 18, False, "", "Spaghetti per 0.5 kg", IMG + "200100001003.jpg"),
    ("مكرونة بينيه 400 جم", "بقالة", "باكت", False, 20, False, "", "Pasta per 0.5 kg", ""),
    ("دقيق فاخر", "بقالة", "كيلو", True, 40, False, "", "Wheat Flour per 1 kg", ""),
    ("سكر أبيض", "بقالة", "كيلو", True, 35, False, "", "White Sugar per 1 kg", IMG + "200100001001.jpg"),
    ("ملح طعام", "بقالة", "كيلو", True, 17, False, "", "Table Salt per 1 kg", ""),
    ("عدس أصفر", "بقالة", "كيلو", True, 110, False, "", "Lentils (Dried) per 0.5 kg", ""),
    ("فول أبيض ناشف", "بقالة", "كيلو", True, 148, False, "", "White Beans (Dried) per 1 kg", ""),
    ("فول مدمس 400 جم", "بقالة", "علبة", False, 35, False, "", "White Beans (Canned) per 0.4 kg", IMG + "200100001006.jpg"),
    ("حمص ناشف", "بقالة", "كيلو", True, 185, True, "سعره بيتحرك كتير — راجعه", "Chickpeas (Dried) per 1 kg", ""),
    ("حمص معلب 400 جم", "بقالة", "علبة", False, 38, False, "", "Chickpeas (Canned) per 0.4 kg", ""),
    ("فاصوليا ناشفة", "بقالة", "كيلو", True, 132, False, "", "Red / Kidney Beans (Dried) per 1 kg", ""),
    ("زيت عباد الشمس 1 لتر", "بقالة", "لتر", False, 121, False, "", "Sunflower Oil per 1 l", IMG + "200100001002.jpg"),
    ("زيت زيتون بكر 500 مل", "بقالة", "زجاجة", False, 385, True, "سعر الزيتون بيتفاوت حسب الماركة", "Virgin Olive Oil per 0.5 l", ""),
    ("صلصة طماطم 200 جم", "بقالة", "علبة", False, 22, False, "", "Tomato Paste per 0.2 kg", ""),
    ("كاتشب 500 جم", "بقالة", "زجاجة", False, 81, False, "", "Ketchup per 0.5 kg", ""),
    ("مايونيز 400 جم", "بقالة", "برطمان", False, 83, False, "", "Mayonnaise per 0.4 kg", ""),
    ("تونة معلبة 150 جم", "بقالة", "علبة", False, 66, False, "", "Tuna Canned per 0.15 kg", ""),
    ("سردين معلب 125 جم", "بقالة", "علبة", False, 53, False, "", "Sardines in Oil per 0.125 kg", ""),
    ("شاي فتلة 25 كيس", "بقالة", "علبة", False, 32, False, "", "Black Tea (Bags) per 25 pcs", ""),
    ("نسكافيه 100 جم", "بقالة", "برطمان", False, 188, False, "", "Instant Coffee per 0.1 kg", IMG + "200100001005.jpg"),
    ("قهوة محوجة 250 جم", "بقالة", "برطمان", False, 383, True, "الأسعار بتفرق حسب المحمص", "Ground Coffee per 0.25 kg", ""),
    ("كاكاو 100 جم", "بقالة", "علبة", False, 90, False, "", "Cocoa Powder per 0.1 kg", ""),
    ("نشا 200 جم", "بقالة", "باكت", False, 18, False, "", "Corn Starch per 0.2 kg", ""),
    ("بيكنج باودر 100 جم", "بقالة", "علبة", False, 28, False, "", "Baking Powder per 0.1 kg", ""),
    ("خميرة فورية", "بقالة", "باكت", False, 5, False, "", "Dry Yeast per 0.01 kg", ""),
    ("عسل أبيض 500 جم", "بقالة", "برطمان", False, 168, True, "سعر العسل بيتفاوت كتير حسب النوع", "Honey per 0.5 kg", ""),
    ("مربى مشمش 400 جم", "بقالة", "برطمان", False, 48, False, "", "Apricot Jam per 0.4 kg", ""),
    ("شوفان 500 جم", "بقالة", "باكت", False, 87, False, "", "Rolled Oats per 0.5 kg", ""),
    ("زبيب 200 جم", "بقالة", "باكت", False, 49, False, "", "Raisins per 0.2 kg", ""),
    ("فول سوداني مملح 200 جم", "بقالة", "باكت", False, 88, False, "", "Salted Peanuts per 0.2 kg", ""),
    ("خل أبيض 1 لتر", "بقالة", "زجاجة", False, 20, False, "", "White Vinegar per 1 l", ""),
    ("سمنة نباتية", "بقالة", "كيلو", True, 129, False, "", "Margarine per 1 kg", ""),

    # ---------- ألبان وأجبان ----------
    ("لبن كامل الدسم 1 لتر", "ألبان", "لتر", False, 56, False, "", "Whole Milk per 1 l", IMG + "200100001008.jpg"),
    ("لبن معلب UHT 1 لتر", "ألبان", "كرتونة", False, 60, False, "", "Whole Milk UHT per 1 l", ""),
    ("لبن خالي الدسم 1 لتر", "ألبان", "لتر", False, 54, False, "", "Semi-Skimmed Milk per 1 l", ""),
    ("لبن بودرة 1 كيلو", "ألبان", "كيلو", False, 424, True, "بيتفاوت حسب الماركة — راجعه", "Whole Milk Powder per 1 kg", ""),
    ("زبادي طبيعي", "ألبان", "كيلو", True, 98, False, "", "Natural Yogurt per 1 kg", IMG + "200100001010.jpg"),
    ("زبادي بالفواكه", "ألبان", "كيلو", True, 120, False, "", "Fruit / Vanilla Yogurt per 1 kg", ""),
    ("زبادي يوناني", "ألبان", "كيلو", True, 257, True, "سعره أعلى من الزبادي العادي — راجعه", "Greek Yogurt per 1 kg", ""),
    ("جبنة بيضاء", "ألبان", "كيلو", True, 390, True, "الأسعار بتفرق كتير حسب النوع والماركة", "White Brined Cheese per 1 kg", IMG + "200100001009.jpg"),
    ("جبنة فيتا", "ألبان", "كيلو", True, 134, False, "", "Feta Cheese per 1 kg", ""),
    ("جبنة رومي", "ألبان", "كيلو", True, 857, True, "غالية ومتفاوتة جدًا — راجعها", "Kashkaval Cheese per 1 kg", ""),
    ("جبنة شيدر", "ألبان", "كيلو", True, 460, True, "بتتفاوت حسب الماركة", "Cheddar Cheese per 1 kg", ""),
    ("جبنة موتزاريلا", "ألبان", "كيلو", True, 361, True, "بتتفاوت حسب الماركة", "Mozzarella Cheese per 1 kg", ""),
    ("جبنة كريمي", "ألبان", "كيلو", True, 400, False, "", "Cream Cheese per 1 kg", ""),
    ("جبنة قريش", "ألبان", "كيلو", True, 182, False, "", "Cottage Cheese per 1 kg", ""),
    ("زبدة طبيعية", "ألبان", "كيلو", True, 938, True, "سعرها عالي ومتفاوت — راجعها", "Butter per 1 kg", ""),
    ("بيض بلدي 30 بيضة", "ألبان", "طبق", False, 199, False, "", "Eggs per 30 pcs", IMG + "200100001011.jpg"),
    ("لبن مكثف محلى 400 جم", "ألبان", "علبة", False, 122, False, "", "Sweetened Condensed Milk per 0.4 kg", ""),
    ("لبن مبخر 400 جم", "ألبان", "علبة", False, 139, False, "", "Evaporated Milk per 0.4 kg", ""),
    ("قشطة طبيعية 1 لتر", "ألبان", "كرتونة", False, 297, True, "نادر في المحلات الصغيرة — راجعها", "Cooking Cream per 1 l", ""),

    # ---------- مشروبات ----------
    ("مياه معدنية 0.5 لتر", "مشروبات", "زجاجة", False, 5, False, "", "Still Water per 0.5 l", ""),
    ("كولا 1.5 لتر", "مشروبات", "زجاجة", False, 64, False, "", "Cola per 1.5 l", ""),
    ("كولا دايت 1.5 لتر", "مشروبات", "زجاجة", False, 69, False, "", "Cola Zero / Diet per 1.5 l", ""),
    ("بيبسي 1.5 لتر", "مشروبات", "زجاجة", False, 40, True, "السعر من صفحة الماركات — راجعه", "Pepsi Soda 1.5 l", ""),
    ("سفن أب 1.5 لتر", "مشروبات", "زجاجة", False, 75, False, "", "Lemon-Lime Soda per 1.5 l", ""),
    ("برتقال صودا 1.5 لتر", "مشروبات", "زجاجة", False, 57, False, "", "Orange Soda per 1.5 l", ""),
    ("عصير مانجو 1 لتر", "مشروبات", "كرتونة", False, 64, False, "", "Mango Juice per 1 l", ""),
    ("عصير برتقال 1 لتر", "مشروبات", "كرتونة", False, 75, False, "", "Orange Juice per 1 l", ""),
    ("عصير تفاح 1 لتر", "مشروبات", "كرتونة", False, 58, False, "", "Apple Juice per 1 l", ""),
    ("نكتار مانجو 1 لتر", "مشروبات", "كرتونة", False, 42, False, "", "Mango Nectar per 1 l", ""),
    ("مشروب طاقة 250 مل", "مشروبات", "علبة", False, 45, False, "", "Energy Drink per 0.25 l", ""),
    ("مياه فوارة 500 مل", "مشروبات", "زجاجة", False, 59, True, "سعرها غالي مقارنة بالمحلات — راجعها", "Sparkling Water per 0.5 l", ""),
    ("شاي أخضر 20 كيس", "مشروبات", "علبة", False, 31, False, "", "Green Tea (Bags) per 20 pcs", ""),
    ("شاي نعناع 20 كيس", "مشروبات", "علبة", False, 26, False, "", "Mint Tea (Bags) per 20 pcs", ""),
    ("بابونج 20 كيس", "مشروبات", "علبة", False, 26, False, "", "Chamomile Tea (Bags) per 20 pcs", ""),

    # ---------- سناكس ----------
    ("شيبسي كبير", "سناكس", "كيس", False, 26, False, "", "Potato Chips (Salted) per 0.15 kg", IMG + "200100001017.jpg"),
    ("بسكويت شاي", "سناكس", "باكت", False, 53, False, "", "Chocolate Sandwich Cookies per 0.2 kg", IMG + "200100001018.jpg"),
    ("بسكويت مالح", "سناكس", "باكت", False, 95, False, "", "Plain / Salted Crackers per 0.2 kg", ""),
    ("كورن فليكس 500 جم", "سناكس", "علبة", False, 131, False, "", "Corn Flakes per 0.5 kg", ""),
    ("شوكولاتة بالحليب 100 جم", "سناكس", "قطعة", False, 112, False, "", "Milk Chocolate per 0.1 kg", ""),
    ("شوكولاتة دارك 100 جم", "سناكس", "قطعة", False, 196, True, "بتتفاوت حسب الماركة", "Dark Chocolate per 0.1 kg", ""),
    ("فشار 500 جم", "سناكس", "باكت", False, 56, False, "", "Popcorn Kernels per 0.5 kg", ""),
    ("لوز 100 جم", "سناكس", "باكت", False, 130, False, "", "Almonds per 0.1 kg", ""),
    ("كاجو 150 جم", "سناكس", "باكت", False, 220, False, "", "Cashew Nuts per 0.15 kg", ""),
    ("فستق 150 جم", "سناكس", "باكت", False, 260, False, "", "Pistachios (Salted, In Shell) per 0.15 kg", ""),

    # ---------- منظفات ----------
    ("مسحوق غسيل 1 كيلو", "منظفات", "كيلو", False, 74, False, "", "Laundry Detergent Powder per 1 kg", ""),
    ("سائل غسيل 1 لتر", "منظفات", "لتر", False, 89, False, "", "Laundry Detergent Liquid per 1 l", ""),
    ("منعم أقمشة 1 لتر", "منظفات", "لتر", False, 87, False, "", "Fabric Softener per 1 l", ""),
    ("سائل أطباق 500 مل", "منظفات", "زجاجة", False, 30, False, "", "Dishwashing Liquid per 0.5 l", ""),
    ("كلور 1 لتر", "منظفات", "زجاجة", False, 32, False, "", "Bleach per 1 l", ""),
    ("منظف زجاج 500 مل", "منظفات", "زجاجة", False, 48, False, "", "Glass Cleaner per 0.5 l", ""),
    ("منظف حمام 750 مل", "منظفات", "زجاجة", False, 178, True, "السعر عالي — راجعه", "Toilet Cleaner (Liquid / Gel) per 0.75 l", ""),
    ("أكياس قمامة 10 أكياس", "منظفات", "باكت", False, 57, False, "", "Garbage Bags per 10 pcs", ""),
    ("سلك مواعين 3 قطع", "منظفات", "باكت", False, 72, False, "", "Kitchen / Dish Sponge per 3 pcs", ""),
    ("مناديل مطبخ 2 لفة", "منظفات", "باكت", False, 31, False, "", "Kitchen Roll / Paper Towels per 2 pcs", ""),
    ("مناديل ورقية 100 منديل", "منظفات", "علبة", False, 9, False, "", "Facial Tissues (Box) per 100 pcs", ""),
    ("ورق تواليت 4 لفة", "منظفات", "باكت", False, 48, False, "", "Toilet Paper (Rolls) per 4 pcs", ""),
    ("فويل ألمنيوم 30 متر", "منظفات", "باكت", False, 300, True, "السعر عالي — راجعه", "Aluminium Foil per 30 m", ""),
    ("بلاستيك تغليف 30 متر", "منظفات", "باكت", False, 84, False, "", "Cling Film per 30 m", ""),

    # ---------- عناية شخصية ----------
    ("شامبو 400 مل", "عناية", "زجاجة", False, 164, False, "", "Shampoo per 0.4 l", ""),
    ("شامبو ضد القشرة 400 مل", "عناية", "زجاجة", False, 155, False, "", "Anti-Dandruff Shampoo per 0.4 l", ""),
    ("بلسم شعر 200 مل", "عناية", "زجاجة", False, 111, False, "", "Hair Conditioner per 0.2 l", ""),
    ("صابون قطع 100 جم", "عناية", "قطعة", False, 24, False, "", "Bar Soap per 0.1 kg", ""),
    ("سائل استحمام 500 مل", "عناية", "زجاجة", False, 67, False, "", "Shower Gel per 0.5 l", ""),
    ("غسول يدين 500 مل", "عناية", "زجاجة", False, 84, False, "", "Liquid Hand Soap per 0.5 l", ""),
    ("معجون أسنان 100 مل", "عناية", "أنبوب", False, 59, False, "", "Toothpaste per 0.075 l", IMG + "200100001020.jpg"),
    ("فرشاة أسنان", "عناية", "قطعة", False, 53, False, "", "Toothbrush per 1 pc", ""),
    ("مزيل عرق رول", "عناية", "قطعة", False, 74, False, "", "Roll-On Deodorant per 0.05 l", ""),
    ("مزيل عرق سبراي", "عناية", "قطعة", False, 165, False, "", "Deodorant Spray per 0.15 l", ""),
    ("كريم جسم 400 مل", "عناية", "زجاجة", False, 267, True, "بتتفاوت حسب الماركة", "Body Lotion per 0.4 l", ""),
    ("كريم يدين", "عناية", "أنبوب", False, 104, False, "", "Hand Cream per 0.075 l", ""),
    ("قطن أذن 200", "عناية", "باكت", False, 68, False, "", "Cotton Swabs per 200 pcs", ""),
    ("قطع قطن 100", "عناية", "باكت", False, 130, False, "", "Cotton Pads per 100 pcs", ""),
    ("فوط صحية 10", "عناية", "باكت", False, 46, False, "", "Sanitary Pads per 10 pcs", ""),
    ("مناديل مبللة 100", "عناية", "باكت", False, 100, False, "", "Wet Wipes per 100 pcs", ""),
    ("غسول فم 500 مل", "عناية", "زجاجة", False, 222, True, "السعر عالي — راجعه", "Mouthwash per 0.5 l", ""),
    ("معجون حلاقة", "عناية", "علبة", False, 259, True, "السعر عالي — راجعه", "Shaving Foam per 0.2 l", ""),
    ("بامبرز 48 قطعة", "عناية", "باكت", False, 336, True, "بيتفاوت حسب المقاس", "Baby Diapers per 48 pcs", ""),
    ("مناديل أطفال مبللة 72", "عناية", "باكت", False, 68, False, "", "Baby Wipes per 72 pcs", ""),

    # ---------- مجمدات ----------
    ("بازلاء مجمدة 500 جم", "مجمدات", "باكت", False, 69, False, "", "Green Peas (Frozen) per 0.5 kg", ""),
    ("خضار مشكل مجمد 400 جم", "مجمدات", "باكت", False, 29, False, "", "Mixed Vegetables (Frozen) per 0.4 kg", ""),
    ("بطاطس مجمدة", "مجمدات", "كيلو", True, 80, False, "", "French Fries (Frozen) per 1 kg", ""),
    ("ناجتس دجاج", "مجمدات", "كيلو", True, 313, False, "", "Chicken Nuggets (Frozen) per 1 kg", ""),
    ("بيتزا مجمدة 330 جم", "مجمدات", "قطعة", False, 129, False, "", "Frozen Pizza Margherita / Cheese per 0.33 kg", ""),
    ("آيس كريم فانيليا 1 لتر", "مجمدات", "علبة", False, 202, False, "", "Vanilla Ice Cream per 1 l", ""),
    ("سمك فيليه مجمد", "مجمدات", "كيلو", True, 347, True, "بيتفاوت حسب النوع", "White Fish Fillets (Frozen) per 1 kg", ""),
    ("ملوخية مجمدة 400 جم", "مجمدات", "باكت", False, 30, True, "مفيش سعر مطابق في المصدر — ده تقدير، راجعه", "تقدير", ""),

    # ---------- لحوم ودواجن ----------
    ("فراخ كاملة", "لحوم", "كيلو", True, 186, True, "السوق عندك 110 — السعر ده متوسط محلات المدينة، راجعه", "Whole Chicken per 1 kg", IMG + "200100001027.jpg"),
    ("صدور دجاج", "لحوم", "كيلو", True, 276, True, "بيتفاوت كتير — راجعه", "Chicken Breast per 1 kg", ""),
    ("وراك دجاج", "لحوم", "كيلو", True, 163, True, "بيتفاوت كتير — راجعه", "Chicken Leg Quarters per 1 kg", ""),
    ("أجنحة دجاج", "لحوم", "كيلو", True, 96, False, "", "Chicken Wings per 1 kg", ""),
    ("لحمة بقري مقطعة", "لحوم", "كيلو", True, 555, True, "بيتفاوت حسب القطعية — راجعه", "Beef Stewing Meat per 1 kg", IMG + "200100001029.jpg"),
    ("لحمة مفرومة", "لحوم", "كيلو", True, 486, True, "بيتفاوت حسب النوع — راجعه", "Minced Beef per 1 kg", ""),
    ("ستيك ريب آي", "لحوم", "كيلو", True, 570, True, "سعر المطاعم أعلى — راجعه", "Beef Ribeye per 1 kg", ""),
    ("فيليه بقري", "لحوم", "كيلو", True, 730, True, "غالي ومتفاوت — راجعه", "Beef Tenderloin per 1 kg", ""),
    ("سجق", "لحوم", "كيلو", True, 453, True, "بيتفاوت حسب الماركة — راجعه", "Frankfurters / Vienna Sausages per 1 kg", ""),
    ("سلامي", "لحوم", "كيلو", True, 504, True, "بيتفاوت حسب الماركة — راجعه", "Salami per 1 kg", ""),
    ("لحمة ضاني", "لحوم", "كيلو", True, 595, True, "بيتفاوت كتير — راجعه", "Lamb Leg per 1 kg", ""),
    ("كبدة بقري", "لحوم", "كيلو", True, 250, True, "مفيش سعر مطابق في المصدر — ده تقدير، راجعه", "تقدير", ""),
    ("جمبري", "لحوم", "كيلو", True, 1300, True, "غالي جدًا ومتفاوت — راجعه", "Shrimp / Prawns (Raw) per 1 kg", ""),
]

def main():
    rows = []
    for i, (name, cat, unit, bw, price, flagged, note, src, img) in enumerate(ITEMS):
        rows.append({
            "name": name, "category": cat, "unit": unit, "by_weight": bw,
            "price": price, "flagged": flagged, "note": note,
            "source_label": src, "source_url": SRC_URL, "image": img, "sort": i * 10,
        })
    with open("/tmp/starter.json", "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)

    def q(v):
        if v is None:
            return "null"
        if isinstance(v, bool):
            return "true" if v else "false"
        if isinstance(v, (int, float)):
            return str(v)
        return "'" + str(v).replace("'", "''") + "'"

    vals = []
    for r in rows:
        vals.append("(" + ", ".join(q(r[k]) for k in
            ("name", "category", "unit", "by_weight", "price", "flagged", "note", "source_label", "source_url", "image", "sort")) + ")")
    sql = "insert into public.starter_items (name, category, unit, by_weight, price, flagged, note, source_label, source_url, image, sort) values\n" + ",\n".join(vals) + ";\n"
    with open("/tmp/starter.sql", "w", encoding="utf-8") as f:
        f.write(sql)
    print("rows:", len(rows), "flagged:", sum(1 for r in rows if r["flagged"]))

if __name__ == "__main__":
    main()
