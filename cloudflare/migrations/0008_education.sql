-- Editorial guides. No medical byline, outcome claims or patient material.
INSERT OR IGNORE INTO blog_categories(id,slug,name)
VALUES ('enive-treatment-guides','treatment-guides','Treatment guides');

INSERT OR IGNORE INTO blog_posts
(id,category_id,title,slug,excerpt,body,featured_image_path,status,published_at) VALUES
('enive-reading-photos',(SELECT id FROM blog_categories WHERE slug='treatment-guides'),
'How to read a before-and-after photograph','reading-before-and-after-photos',
'Lighting, timing and expression can change what you see. Here are three details to look for when comparing photographs.',
'Cover one photograph with your hand and describe the other in a few words. Where is the light coming from? Is the person facing the camera, or turned slightly away? Is the face relaxed? Now switch photographs and ask the same questions.

Start with the lighting. A window to one side casts a different shadow from a light directly in front of the face. Look at both sides of the nose or under the chin. If the shadows change direction, it may be difficult to compare the contours fairly.

Next, check the expression. If you are curious about lines that appear when you smile, ask to see both photographs with the same smile. Two relaxed portraits can help you explore a different question.

Finally, ask about time. When was the second photograph taken? Was there one appointment or a series? Did anything else change between the photographs? The answers give context that a pair of images alone cannot provide.

Bring one observation to your consultation. For example, “I like the way the smile looks in this photograph. What would you look at in my own smile before discussing options?” A photograph can help you describe a preference. It cannot predict your individual result.',
'/assets/images/gallery-studio-architecture.webp','published',CURRENT_TIMESTAMP),
('enive-laser-areas',(SELECT id FROM blog_categories WHERE slug='treatment-guides'),
'What counts as an area for laser hair removal?','laser-hair-removal-area-guide',
'Turn a list of small, medium and large areas into a clear appointment estimate.',
'Suppose you want to compare a combined appointment with two individual areas. Before comparing the numbers, check that both quotes cover the same boundaries. “Legs” could mean the lower legs to one person and the full legs to another.

Write down the areas in your own words. Include whether you mean one side or both, and where you would like each area to start and end. Ask the team to match each description to a line on the menu.

When a package lists a maximum number of areas, ask which combinations qualify. Does a pair of underarms count as one selection? Can you substitute an area? Get the precise list in writing before comparing the package price with separate visits.

Separate the cost of one appointment from the cost of a series. Ask how the team will decide when to review progress, whether touch-ups are priced separately and how long a package remains available to use.

A useful question to finish with is “Could you show me the coverage and price for my first visit, then list any future visits separately?” That gives you a clear starting point for the conversation.',
'/assets/images/services/laser-hair-removal-hero.webp','published',CURRENT_TIMESTAMP);
