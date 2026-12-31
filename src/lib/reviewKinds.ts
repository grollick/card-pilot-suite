/**
 * Two kinds of words about a pro can show on a card:
 *  - a review a customer left through the review form (the server marks it `from_customer`);
 *  - a testimonial the pro typed in themselves.
 * Only customer reviews carry stars, count as "reviews" and feed the average. A testimonial is
 * shown with the label below and no stars, so nothing a pro writes about themselves looks rated.
 */
export const TESTIMONIAL_LABEL = "Testimonial";
export const CUSTOMER_REVIEWS_HEADING = "What Customers Are Saying";
export const TESTIMONIALS_HEADING = "Testimonials";

export interface ReviewLike {
  rating: number;
  from_customer?: boolean | null;
}

export const isCustomerReview = (review: ReviewLike): boolean => review.from_customer === true;

export function reviewSummary<T extends ReviewLike>(reviews: T[]) {
  const customer = reviews.filter(isCustomerReview);
  const testimonials = reviews.filter((r) => !isCustomerReview(r));
  const count = customer.length;
  const average = count ? customer.reduce((sum, r) => sum + r.rating, 0) / count : 0;
  return {
    /** Reviews left by customers: these have stars and are counted. */
    customer,
    /** Entered by the pro: shown as testimonials, never counted. */
    testimonials,
    /** Customer reviews first, then testimonials. */
    ordered: [...customer, ...testimonials],
    count,
    average,
    heading: count ? CUSTOMER_REVIEWS_HEADING : TESTIMONIALS_HEADING,
  };
}
