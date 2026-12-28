ALTER TABLE blog_posts ADD COLUMN reviewer_name TEXT;
ALTER TABLE blog_posts ADD COLUMN reviewer_credentials TEXT;
ALTER TABLE blog_posts ADD COLUMN reviewed_on TEXT;
ALTER TABLE blog_posts ADD COLUMN review_stamp TEXT;

-- Retire a previous sign-off if the article changes outside the review form.
CREATE TRIGGER invalidate_article_review
AFTER UPDATE ON blog_posts
WHEN OLD.review_stamp IS NOT NULL AND NEW.review_stamp IS OLD.review_stamp AND (
  NEW.body IS NOT OLD.body OR NEW.title IS NOT OLD.title OR NEW.slug IS NOT OLD.slug
  OR NEW.excerpt IS NOT OLD.excerpt OR NEW.featured_image_path IS NOT OLD.featured_image_path
  OR NEW.reviewer_name IS NOT OLD.reviewer_name OR NEW.reviewed_on IS NOT OLD.reviewed_on
  OR NEW.reviewer_credentials IS NOT OLD.reviewer_credentials
)
BEGIN
  UPDATE blog_posts SET review_stamp=NULL, reviewer_name=NULL, reviewer_credentials=NULL, reviewed_on=NULL
  WHERE id=NEW.id;
END;
