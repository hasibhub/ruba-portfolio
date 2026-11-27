const menuButton = document.getElementById("menuDots");
const dropdownMenu = document.getElementById("dropdownMenu");

if (menuButton && dropdownMenu) {
  menuButton.addEventListener("click", (event) => {
    event.stopPropagation();

    const isOpen = dropdownMenu.classList.toggle("show");
    menuButton.setAttribute("aria-expanded", String(isOpen));
  });

  dropdownMenu.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      dropdownMenu.classList.remove("show");
      menuButton.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".menu-area")) {
      dropdownMenu.classList.remove("show");
      menuButton.setAttribute("aria-expanded", "false");
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      dropdownMenu.classList.remove("show");
      menuButton.setAttribute("aria-expanded", "false");
    }
  });
}

// Highlight the current navigation section
const sections = document.querySelectorAll("main section[id]");
const navLinks = document.querySelectorAll(".dropdown-menu .main-menu-link");

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        navLinks.forEach((link) => {
          link.classList.toggle(
            "active",
            link.getAttribute("href") === `#${entry.target.id}`
          );
        });
      }
    });
  }, { threshold: 0.25 });

  sections.forEach((section) => observer.observe(section));
}


// Public portfolio reviews: moderated submissions stored in Supabase.
(() => {
  const form = document.getElementById('visitorReviewForm');
  if (!form) return;
  const buttons = [...document.querySelectorAll('.review-face-choice')];
  const status = document.getElementById('reviewFormStatus');
  const community = document.getElementById('communityReviews');
  const config = window.PORTFOLIO_SUPABASE || {};
  const configured = /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(config.url || '') &&
    typeof config.publishableKey === 'string' && config.publishableKey.length > 15 &&
    !config.publishableKey.includes('PASTE_');
  let selected = '1';
  let busy = false;
  const message = (value) => { status.hidden = false; status.textContent = value; };
  const headers = () => ({ apikey: config.publishableKey, Authorization: `Bearer ${config.publishableKey}` });
  buttons.forEach(button => button.addEventListener('click', () => {
    selected = button.dataset.face;
    buttons.forEach(item => {
      const active = item === button;
      item.classList.toggle('is-selected', active);
      item.setAttribute('aria-pressed', String(active));
    });
  }));
  function displayReview(target, review, animate = false) {
    // Capture current card positions so the grid can smoothly reflow when a new review arrives.
    const previousPositions = animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? new Map([...target.children].map(item => [item, item.getBoundingClientRect()]))
      : new Map();
    const face = [1, 2, 3].includes(Number(review.face)) ? Number(review.face) : 1;
    const card = document.createElement('article');
    card.className = 'review-card community-review-card';

    const top = document.createElement('div');
    top.className = 'review-card-top';

    const reaction = document.createElement('div');
    reaction.className = `pixel-reaction pixel-reaction--${face === 2 ? 'love' : face === 3 ? 'thinking' : 'happy'}`;

    const img = document.createElement('img');
    img.src = `images/review-face-${face}.png`;
    img.alt = 'Pixel reaction';
    img.width = 70;
    img.height = 70;
    img.loading = 'lazy';

    const glow = document.createElement('span');
    glow.className = 'reaction-glow';
    glow.setAttribute('aria-hidden', 'true');
    glow.textContent = '✦';

    const spark = document.createElement('span');
    spark.className = 'reaction-spark';
    spark.setAttribute('aria-hidden', 'true');
    spark.textContent = '♡';

    reaction.append(img, glow, spark);

    const quote = document.createElement('span');
    quote.className = 'review-quote-mark';
    quote.setAttribute('aria-hidden', 'true');
    quote.textContent = '“';

    top.append(reaction, quote);

    const name = document.createElement('strong');
    name.className = 'community-review-name';
    name.textContent = review.name;

    const body = document.createElement('p');
    body.textContent = review.review;
    body.setAttribute('dir', 'auto');

    const footer = document.createElement('div');
    footer.className = 'review-card-footer';

    const rule = document.createElement('span');
    rule.className = 'review-rule';

    const label = document.createElement('small');
    label.textContent = 'Community Review';

    footer.append(rule, label);
    card.append(top, name, body, footer);
    target.append(card);

    if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // Animate existing cards from their old positions to their new grid positions (FLIP).
      requestAnimationFrame(() => {
        previousPositions.forEach((oldRect, item) => {
          const newRect = item.getBoundingClientRect();
          const dx = oldRect.left - newRect.left;
          const dy = oldRect.top - newRect.top;
          if (dx || dy) {
            item.animate(
              [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
              { duration: 560, easing: 'cubic-bezier(.2,.8,.2,1)' }
            );
          }
        });
        card.animate(
          [
            { opacity: 0, transform: 'translateY(-28px) scale(.94)', filter: 'blur(5px)' },
            { opacity: 1, transform: 'translateY(0) scale(1)', filter: 'blur(0)' }
          ],
          { duration: 680, easing: 'cubic-bezier(.16,1,.3,1)' }
        );
      });
    }
  }
  async function loadReviews() {
    if (!configured || !community) return;
    try {
      const response = await fetch(`${config.url}/rest/v1/portfolio_reviews?select=name,review,face&approved=eq.true&order=created_at.desc&limit=100`, { headers: headers() });
      if (!response.ok) throw Error('Unable to load reviews');
      const reviews = await response.json();
      community.replaceChildren();
      reviews.reverse().forEach(review => displayReview(community, review));
    } catch (error) { console.warn('Portfolio reviews:', error.message); }
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const name = form.elements.name.value.trim();
    const review = form.elements.review.value.trim();
    if (!name || !review || name.length > 50 || review.length > 600) return;
    if (!configured) { message('Review submissions are not connected yet. Please try again later.'); return; }
    const submit = form.querySelector('[type="submit"]');
    busy = true; submit.disabled = true;
    message('Submitting your review...');
    try {
      const response = await fetch(`${config.url}/rest/v1/portfolio_reviews`, {
        method: 'POST',
        headers: { ...headers(), 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ name, review, face: Number(selected) })
      });
      if (!response.ok) throw Error(`Submission failed (${response.status})`);
      displayReview(community, { name, review, face: selected }, true);
      form.reset();
      message('Thank you! Your review was submitted. It is visible here for now and will appear publicly after approval.');
    } catch (error) {
      console.error('Portfolio review submission:', error);
      message('Could not submit your review. Please try again later.');
    } finally { busy = false; submit.disabled = false; }
  });
  loadReviews();
})();
