-- Practice logistics only. These entries have no clinical byline.
INSERT OR IGNORE INTO blog_categories (id,slug,name) VALUES
('enive-planning','visit-planning','Visit planning'),
('enive-concierge','concierge','Concierge');

INSERT OR IGNORE INTO blog_posts
(id,category_id,title,slug,excerpt,body,featured_image_path,status,published_at) VALUES
('enive-first-visit',(SELECT id FROM blog_categories WHERE slug='visit-planning'),
'The three notes to bring to your first consultation','first-consultation-sugar-land',
'A short exercise to put your preferences into words before you visit our Sugar Land practice.',
'Imagine leaving your appointment with one question answered. What would it be? It might be as simple as “Can we talk about the lines I notice in photos?” A question gives us a place to begin even if you have never looked at a treatment menu.

First, write down what you notice and when. If you like the way your skin looks in the morning but something changes by the afternoon, that detail is more helpful than a long list of products you are considering.

Next, make a note of what you love. The way your eyes crease when you laugh, the curve of your lips or a familiar expression can be central to how you see yourself. Give those details as much space in the conversation as the things you would like to change.

Finally, write down your boundaries. These might include a budget, time away from work or an upcoming event. Ask what a plan would cost over time and when you would need to return.

ENIVÈ offers a complimentary consultation by appointment in Sugar Land. If you are still deciding between services, select a consultation and bring your three notes.',
'/assets/images/ritual-editorial.webp','published',CURRENT_TIMESTAMP),
('enive-pricing',(SELECT id FROM blog_categories WHERE slug='visit-planning'),
'How to read a treatment estimate','reading-a-treatment-estimate',
'Per unit, per syringe or per visit? Five questions for comparing costs with confidence.',
'Two prices on a treatment menu can look very different because they describe different things. Before comparing numbers, look at the words beside them.

What does the price cover? A per-unit figure is the price for one unit. A per-syringe figure refers to a different measure. A starting price shows the lower end of a range. None of these tells you the final bill on its own.

How many are included? Ask the provider to write down the quantity, the price for each and the estimated total. For a service listed by area, ask which areas count separately.

Which items are optional? It helps to see the base appointment and any proposed additions on separate lines. You can then discuss what fits your priorities.

What about later visits? Ask whether the estimate covers one appointment or several, whether a follow-up has its own fee and how long the quote is valid.

What could change the total? If your preferences change on the day, ask to see an updated estimate before you decide. Bring your budget to the conversation early so the plan reflects it.',
'/assets/images/gallery-water-glass.webp','published',CURRENT_TIMESTAMP),
('enive-hosting',(SELECT id FROM blog_categories WHERE slug='concierge'),
'Planning a private wellness visit in Greater Houston','planning-a-concierge-visit',
'Start with the space, the guest list and a little room for privacy.',
'A quiet appointment at home and a wellness afternoon for a team call for different plans. When you contact ENIVÈ, start with the neighborhood, two possible dates and an approximate headcount. The team can check availability and which services can travel to your location.

Walk through the space as a guest. Where will people arrive? Is there a quiet room with a door where each guest can speak privately? In an office, consider whether someone can step away without having to explain their appointment to colleagues.

Keep the invitation simple. Share the location, timing and a way to ask the practice questions directly. Leave medical details out of shared sign-up sheets and group chats. Each guest can discuss their interests privately with the provider.

Before confirming, ask for a written quote that separates travel, setup and individual services. Check who handles changes in headcount and how much time the team needs before the first appointment. A little space between appointments gives each person room to ask questions.',
'/assets/images/concierge-editorial.webp','published',CURRENT_TIMESTAMP);
