-- ============================================
-- SAMPLE DATA: McDonald's Restaurant
-- ============================================

-- 1. INSERT RESTAURANT
INSERT INTO restaurants (
    name, 
    slug, 
    logo_url, 
    primary_color, 
    contact_email, 
    contact_phone, 
    address, 
    city, 
    country, 
    currency, 
    tax_rate, 
    service_charge_rate, 
    is_active
) VALUES (
    'McDonald''s Cairo Downtown',
    'mcdonalds-cairo-downtown',
    'https://upload.wikimedia.org/wikipedia/commons/3/36/McDonald%27s_Golden_Arches.svg',
    '#FFC72C', -- McDonald's yellow
    'info@mcdonalds-egypt.com',
    '+20 2 1234 5678',
    '123 Tahrir Square, Downtown',
    'Cairo',
    'Egypt',
    'EGP',
    14.00, -- 14% VAT in Egypt
    12.00, -- 12% service charge
    true
);

-- 2. INSERT RESTAURANT CONFIG (Optional)
INSERT INTO restaurant_config (
    restaurant_id,
    payment_gateway,
    opening_time,
    closing_time,
    receipt_footer_text
) VALUES (
    1, -- Assuming this is the first restaurant (restaurant_id = 1)
    'paymob',
    '08:00:00',
    '23:59:59',
    'Thank you for choosing McDonald''s! I''m lovin'' it!'
);

-- 3. INSERT STAFF USERS
-- Admin user (password: admin123 - hashed with bcrypt)
INSERT INTO users (
    restaurant_id,
    email,
    password_hash,
    full_name,
    role,
    phone,
    is_active
) VALUES 
(1, 'admin@mcdonalds-cairo.com', '$2a$10$XqZ9Y6uV.M2fL8B3K7HwVeO1.N5p4R6tU8sW9xY0zZ1aA2bB3cC4d', 'Ahmed Hassan', 'admin', '+20 100 123 4567', true),
(1, 'cashier@mcdonalds-cairo.com', '$2a$10$XqZ9Y6uV.M2fL8B3K7HwVeO1.N5p4R6tU8sW9xY0zZ1aA2bB3cC4d', 'Sara Mohamed', 'cashier', '+20 100 234 5678', true),
(1, 'kitchen@mcdonalds-cairo.com', '$2a$10$XqZ9Y6uV.M2fL8B3K7HwVeO1.N5p4R6tU8sW9xY0zZ1aA2bB3cC4d', 'Omar Ali', 'kitchen', '+20 100 345 6789', true);

-- 4. INSERT TABLES (10 tables with unique QR codes)
INSERT INTO tables (
    restaurant_id,
    table_number,
    qr_code,
    capacity,
    status,
    location
) VALUES 
(1, '1', 'mcdonalds-cairo-downtown-T1-a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6', 4, 'available', 'Indoor'),
(1, '2', 'mcdonalds-cairo-downtown-T2-b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7', 4, 'available', 'Indoor'),
(1, '3', 'mcdonalds-cairo-downtown-T3-c3d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8', 4, 'available', 'Indoor'),
(1, '4', 'mcdonalds-cairo-downtown-T4-d4e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9', 2, 'available', 'Indoor'),
(1, '5', 'mcdonalds-cairo-downtown-T5-e5f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0', 2, 'available', 'Indoor'),
(1, '6', 'mcdonalds-cairo-downtown-T6-f6g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1', 6, 'available', 'Outdoor'),
(1, '7', 'mcdonalds-cairo-downtown-T7-g7h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2', 6, 'available', 'Outdoor'),
(1, '8', 'mcdonalds-cairo-downtown-T8-h8i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3', 4, 'available', 'Window Seat'),
(1, '9', 'mcdonalds-cairo-downtown-T9-i9j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4', 4, 'available', 'Window Seat'),
(1, '10', 'mcdonalds-cairo-downtown-T10-j0k1l2m3n4o5p6q7r8s9t0u1v2w3x4y5', 8, 'available', 'Family Section');

-- 5. INSERT MENU ITEMS

-- BURGERS
INSERT INTO menu_items (
    restaurant_id,
    name,
    description,
    category,
    price,
    image_url,
    is_available,
    preparation_time,
    calories,
    is_vegetarian,
    is_spicy,
    display_order
) VALUES 
(1, 'Big Mac', 'Two 100% beef patties, special sauce, lettuce, cheese, pickles, onions on a sesame seed bun', 'Burgers', 85.00, 'https://images.unsplash.com/photo-1550547660-d9450f859349', true, 8, 563, false, false, 1),
(1, 'Quarter Pounder with Cheese', 'Quarter pound 100% beef patty, cheese, onions, pickles, mustard, ketchup', 'Burgers', 90.00, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd', true, 8, 520, false, false, 2),
(1, 'McChicken', 'Breaded chicken patty, lettuce, mayo on a toasted bun', 'Burgers', 65.00, 'https://images.unsplash.com/photo-1606755962773-d324e0a13086', true, 7, 400, false, false, 3),
(1, 'Filet-O-Fish', 'Wild-caught Alaskan Pollock, tartar sauce, cheese on a steamed bun', 'Burgers', 70.00, 'https://images.unsplash.com/photo-1619221882461-1d7e79c43ac1', true, 9, 390, false, false, 4),
(1, 'McVeggie', 'Vegetable patty, lettuce, tomato, cheese, mayo', 'Burgers', 60.00, 'https://images.unsplash.com/photo-1520072959219-c595dc870360', true, 7, 340, true, false, 5),
(1, 'Double Cheeseburger', 'Two beef patties, double cheese, pickles, onions, ketchup, mustard', 'Burgers', 75.00, 'https://images.unsplash.com/photo-1572802419224-296b0aeee0d9', true, 8, 450, false, false, 6);

-- CHICKEN & FISH
INSERT INTO menu_items (
    restaurant_id,
    name,
    description,
    category,
    price,
    image_url,
    is_available,
    preparation_time,
    calories,
    is_vegetarian,
    is_spicy,
    display_order
) VALUES 
(1, 'McNuggets (6 pieces)', 'Tender chicken breast pieces in a crispy coating', 'Chicken & Fish', 55.00, 'https://images.unsplash.com/photo-1562967916-ca8817f940a1', true, 6, 250, false, false, 7),
(1, 'McNuggets (9 pieces)', 'Tender chicken breast pieces in a crispy coating', 'Chicken & Fish', 75.00, 'https://images.unsplash.com/photo-1562967916-ca8817f940a1', true, 6, 375, false, false, 8),
(1, 'Crispy Chicken Sandwich', 'Crispy chicken fillet, lettuce, mayo on a toasted bun', 'Chicken & Fish', 68.00, 'https://images.unsplash.com/photo-1606755962773-d324e0a13086', true, 8, 470, false, false, 9),
(1, 'Spicy McChicken', 'Breaded spicy chicken patty, lettuce, mayo', 'Chicken & Fish', 68.00, 'https://images.unsplash.com/photo-1606755962773-d324e0a13086', true, 7, 420, false, true, 10);

-- SIDES
INSERT INTO menu_items (
    restaurant_id,
    name,
    description,
    category,
    price,
    image_url,
    is_available,
    preparation_time,
    calories,
    is_vegetarian,
    is_spicy,
    allergens,
    display_order
) VALUES 
(1, 'French Fries (Small)', 'Golden crispy fries', 'Sides', 20.00, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877', true, 4, 230, true, false, NULL, 11),
(1, 'French Fries (Medium)', 'Golden crispy fries', 'Sides', 28.00, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877', true, 4, 340, true, false, NULL, 12),
(1, 'French Fries (Large)', 'Golden crispy fries', 'Sides', 35.00, 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877', true, 4, 510, true, false, NULL, 13),
(1, 'Apple Slices', 'Fresh sliced apples', 'Sides', 15.00, 'https://images.unsplash.com/photo-1568702846914-96b305d2aaeb', true, 2, 15, true, false, NULL, 14),
(1, 'Mozzarella Sticks (4 pieces)', 'Breaded mozzarella cheese sticks', 'Sides', 40.00, 'https://images.unsplash.com/photo-1531749668029-2db88e4276c7', true, 6, 320, true, false, ARRAY['dairy'], 15);

-- DESSERTS
INSERT INTO menu_items (
    restaurant_id,
    name,
    description,
    category,
    price,
    image_url,
    is_available,
    preparation_time,
    calories,
    is_vegetarian,
    is_spicy,
    allergens,
    display_order
) VALUES 
(1, 'McFlurry Oreo', 'Soft serve ice cream with Oreo cookie pieces', 'Desserts', 35.00, 'https://images.unsplash.com/photo-1563805042-7684c019e1cb', true, 3, 340, true, false, ARRAY['dairy', 'gluten'], 16),
(1, 'McFlurry M&M', 'Soft serve ice cream with M&M chocolate candies', 'Desserts', 35.00, 'https://images.unsplash.com/photo-1563805042-7684c019e1cb', true, 3, 320, true, false, ARRAY['dairy'], 17),
(1, 'Apple Pie', 'Warm apple pie with cinnamon', 'Desserts', 25.00, 'https://images.unsplash.com/photo-1535920527002-b35e96722eb9', true, 2, 240, true, false, ARRAY['gluten'], 18),
(1, 'Chocolate Chip Cookie', 'Soft-baked chocolate chip cookie', 'Desserts', 18.00, 'https://images.unsplash.com/photo-1499636136210-6f4ee915583e', true, 1, 160, true, false, ARRAY['dairy', 'gluten', 'eggs'], 19),
(1, 'Vanilla Cone', 'Soft serve vanilla ice cream cone', 'Desserts', 12.00, 'https://images.unsplash.com/photo-1563805042-7684c019e1cb', true, 2, 200, true, false, ARRAY['dairy'], 20);

-- DRINKS
INSERT INTO menu_items (
    restaurant_id,
    name,
    description,
    category,
    price,
    image_url,
    is_available,
    preparation_time,
    calories,
    is_vegetarian,
    is_spicy,
    display_order
) VALUES 
(1, 'Coca-Cola (Small)', 'Refreshing Coca-Cola', 'Drinks', 15.00, 'https://images.unsplash.com/photo-1554866585-cd94860890b7', true, 1, 140, true, false, 21),
(1, 'Coca-Cola (Medium)', 'Refreshing Coca-Cola', 'Drinks', 20.00, 'https://images.unsplash.com/photo-1554866585-cd94860890b7', true, 1, 210, true, false, 22),
(1, 'Coca-Cola (Large)', 'Refreshing Coca-Cola', 'Drinks', 25.00, 'https://images.unsplash.com/photo-1554866585-cd94860890b7', true, 1, 310, true, false, 23),
(1, 'Sprite (Medium)', 'Lemon-lime soda', 'Drinks', 20.00, 'https://images.unsplash.com/photo-1625772299848-391b6a87d7b3', true, 1, 190, true, false, 24),
(1, 'Fanta Orange (Medium)', 'Orange flavored soda', 'Drinks', 20.00, 'https://images.unsplash.com/photo-1621506289937-a8e4df240d0b', true, 1, 200, true, false, 25),
(1, 'Iced Coffee', 'Cold brew coffee with milk', 'Drinks', 30.00, 'https://images.unsplash.com/photo-1517487881594-2787fef5ebf7', true, 3, 140, true, false, 26),
(1, 'Orange Juice', 'Fresh orange juice', 'Drinks', 25.00, 'https://images.unsplash.com/photo-1600271886742-f049cd451bba', true, 2, 110, true, false, 27),
(1, 'Bottled Water', 'Pure bottled water', 'Drinks', 10.00, 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d', true, 1, 0, true, false, 28);

-- HAPPY MEAL
INSERT INTO menu_items (
    restaurant_id,
    name,
    description,
    category,
    price,
    image_url,
    is_available,
    preparation_time,
    calories,
    is_vegetarian,
    is_spicy,
    display_order
) VALUES 
(1, 'Happy Meal - Cheeseburger', 'Cheeseburger, small fries, apple slices, drink, and toy', 'Happy Meal', 60.00, 'https://images.unsplash.com/photo-1619221882461-1d7e79c43ac1', true, 8, 475, false, false, 29),
(1, 'Happy Meal - McNuggets (4pc)', '4 piece McNuggets, small fries, apple slices, drink, and toy', 'Happy Meal', 58.00, 'https://images.unsplash.com/photo-1562967916-ca8817f940a1', true, 7, 395, false, false, 30);

-- BREAKFAST (Optional - mark as unavailable if not serving)
INSERT INTO menu_items (
    restaurant_id,
    name,
    description,
    category,
    price,
    image_url,
    is_available,
    preparation_time,
    calories,
    is_vegetarian,
    is_spicy,
    allergens,
    display_order
) VALUES 
(1, 'Egg McMuffin', 'Freshly cracked egg, Canadian bacon, cheese on an English muffin', 'Breakfast', 50.00, 'https://images.unsplash.com/photo-1608039829572-78524f79c4c7', false, 6, 300, false, false, ARRAY['eggs', 'dairy', 'gluten'], 31),
(1, 'Hotcakes', 'Fluffy hotcakes with butter and syrup', 'Breakfast', 45.00, 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445', false, 5, 580, true, false, ARRAY['eggs', 'dairy', 'gluten'], 32);

-- ============================================
-- VERIFICATION QUERIES
-- ============================================

-- Check inserted data
-- SELECT * FROM restaurants WHERE slug = 'mcdonalds-cairo-downtown';
-- SELECT * FROM tables WHERE restaurant_id = 1;
-- SELECT * FROM menu_items WHERE restaurant_id = 1 ORDER BY category, display_order;
-- SELECT * FROM users WHERE restaurant_id = 1;