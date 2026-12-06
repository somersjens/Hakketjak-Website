const books = [
  {
    title: ["A Queen", "to Come"],
    series: "Prequel Trilogy · Book 1",
    cover: "queen",
    turnLight: "#edc290",
    hook: "Five siblings in magic. An ancient power reborn. A queen they must bring home alive.",
    summary: "Raised as a human, Gayle Mendosa has no idea she carries the first Affinite queen’s magic. A Dark King wants it for himself. Can the five Asters bring her home alive?",
    kindle: "B09592JB5V",
    paperback: "908308681X",
    prices: ["€0,89", "€13,24"],
  },
  {
    title: ["A World", "to Lose"],
    series: "Prequel Trilogy · Book 2",
    cover: "world",
    turnLight: "#f1cb88",
    hook: "A Dark King makes his move in North America, where the Asters are about to discover how much they stand to lose.",
    summary: "The Asters are still reeling when a Dark King makes his move. Their search for answers leads Sky and Sophie into the North American Underworld, and into his hands.",
    kindle: "B095CXDYTD",
    paperback: "9083086836",
    prices: ["€1,73", "€13,24"],
  },
  {
    title: ["A Threat", "to Remain"],
    series: "Prequel Trilogy · Book 3",
    cover: "threat",
    turnLight: "#d7b4ff",
    hook: "Their mission has split them up. To survive the North American Underworld, the Asters will have to find a way back to each other.",
    summary: "The Asters are separated and two of them are behind bars. Getting everyone out alive means trusting each other and using their magic in ways they’ve never tried.",
    kindle: "B0993ZWBKR",
    paperback: "9083086852",
    prices: ["€1,73", "€13,24"],
  },
  {
    title: ["From Fury", "Reborn"],
    series: "Asters Original Series · Book 1",
    cover: "fury",
    turnLight: "#c6eb94",
    hook: "A rescue mission takes the five Asters deep into the Amazon, where two enemies stand between them and a way home.",
    summary: "A Disciple attack in the Amazon rainforest leaves a single known survivor. The Asters head into the jungle to find out what happened, with Darkness on their trail.",
    kindle: "B0B6STK9MG",
    paperback: "9083086879",
    prices: ["€5,46", "€23,52"],
  },
  {
    title: ["A Crown", "Denied"],
    series: "Asters Original Series · Book 2",
    cover: "crown",
    turnLight: "#a3d8ff",
    hook: "Back on Saluverus, Gayle and the Asters prepare for a rematch while old loyalties begin to fray.",
    summary: "Gayle returns to Saluverus as the Asters prepare to face King Kyra again. They need to work together, even as Gayle challenges the traditions that made them who they are.",
    kindle: "B0BSLP4HBP",
    paperback: "9083312704",
    prices: ["€5,46", "€25,54"],
  },
  {
    title: ["Electric", "Storm"],
    series: "Asters Original Series · Book 3",
    cover: "storm",
    turnLight: "#ffdb75",
    hook: "War is coming, and Sophie has ten days to help Gayle master her powers before the Asters lose theirs.",
    summary: "Aster magic is fading. Sophie has ten days to help Gayle control hers before war breaks out. With the Affinites divided, the Asters have little room for error.",
    kindle: "B0FXXQJ9GV",
    paperback: "9083312739",
    prices: ["€4,28", "€26,38"],
  },
];

const carousel = document.querySelector("[data-carousel]");
const purchase = document.querySelector("#order");
const swipeArea = carousel.querySelector("[data-swipe]");
const book = carousel.querySelector("[data-book]");
const bookMotion = carousel.querySelector("[data-book-motion]");
const magic = carousel.querySelector("[data-book-magic]");
const heroCopy = carousel.querySelector(".hero-copy");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const front = carousel.querySelector("[data-front]");
const back = carousel.querySelector("[data-back]");
const cover = carousel.querySelector("[data-cover]");
const coverButton = carousel.querySelector("[data-flip-cover]");
const flipButton = carousel.querySelector("[data-flip]");
const flipLabel = carousel.querySelector("[data-flip-label]");
const previous = carousel.querySelector("[data-previous]");
const next = carousel.querySelector("[data-next]");
const pagination = carousel.querySelector("[data-pagination]");
const count = carousel.querySelector("[data-count]");
let currentIndex = 0;
let flipped = false;
let gesture;
let suppressCoverClick = false;
let turnAnimations = [];
let bookEcho;

const bookName = index => books[index].title.join(" ");
const amazonEdition = asin => `https://www.amazon.nl/dp/${asin}`;
const twoDigits = number => String(number).padStart(2, "0");

const dots = books.map((entry, index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", `Book ${index + 1} of ${books.length}: ${entry.title.join(" ")}`);
  button.addEventListener("click", () => selectBook(index));
  pagination.append(button);
  return button;
});

function setFlipped(showBack) {
  flipped = showBack;
  book.classList.toggle("is-flipped", showBack);
  front.setAttribute("aria-hidden", String(showBack));
  back.setAttribute("aria-hidden", String(!showBack));

  const side = showBack ? "front" : "back";
  const label = `Show the ${side} of ${bookName(currentIndex)}`;
  coverButton.setAttribute("aria-label", label);
  flipButton.setAttribute("aria-label", showBack ? label : `Flip book: show the back of ${bookName(currentIndex)}`);
  flipLabel.textContent = showBack ? "Show front" : "Flip book";
}

function animateBookTurn(direction, light) {
  turnAnimations.forEach(animation => animation.cancel());
  bookEcho?.remove();

  const echo = (flipped ? back : front).cloneNode(true);
  echo.removeAttribute("id");
  for (const element of [echo, ...echo.querySelectorAll("*")]) {
    for (const key of Object.keys(element.dataset)) delete element.dataset[key];
  }
  echo.classList.add("book-echo");
  echo.setAttribute("aria-hidden", "true");
  swipeArea.append(echo);
  bookEcho = echo;

  const easing = "cubic-bezier(.22,.65,.29,1)";
  const departure = echo.animate([
    { opacity: .9, transform: "translateX(0) scale(1)" },
    { opacity: 0, transform: `translateX(${-direction * 36}px) rotateY(${direction * 11}deg) scale(.93)` },
  ], { duration: 380, easing });
  departure.onfinish = () => echo.remove();

  magic.style.setProperty("--turn-light", light);
  turnAnimations = [
    departure,
    bookMotion.animate([
      { opacity: .18, transform: `translateX(${direction * 38}px) rotateY(${-direction * 18}deg) scale(.95)` },
      { opacity: 1, transform: "translateX(0) rotateY(0) scale(1)" },
    ], { duration: 540, easing }),
    magic.animate([
      { opacity: 0, transform: `translate(-50%, -50%) rotate(${-direction * 32}deg) scale(.69)` },
      { opacity: .85, offset: .26 },
      { opacity: 0, transform: `translate(-50%, -50%) rotate(${direction * 36}deg) scale(1.13)` },
    ], { duration: 690, easing }),
    heroCopy.animate([
      { opacity: .45, transform: "translateY(7px)" },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 390, easing }),
  ];
}

function selectBook(index) {
  const nextIndex = (index + books.length) % books.length;
  if (nextIndex === currentIndex) return;

  if (!reducedMotion.matches && magic && typeof bookMotion?.animate === "function") {
    animateBookTurn(Math.sign(index - currentIndex), books[nextIndex].turnLight);
  }
  currentIndex = nextIndex;

  // Present each newly selected title with its front facing the reader.
  if (flipped) {
    book.style.transition = "none";
    setFlipped(false);
    book.getBoundingClientRect();
    book.style.removeProperty("transition");
  }

  updateBook();
}

function updateBook() {
  const { title, series, cover: coverName, hook, summary, kindle, paperback, prices } = books[currentIndex];
  const fullTitle = bookName(currentIndex);
  carousel.querySelector("[data-title-start]").textContent = title[0];
  carousel.querySelector("[data-title-end]").textContent = title[1];
  carousel.querySelector("[data-series]").textContent = series;
  carousel.querySelector("[data-hook]").textContent = hook;
  carousel.querySelector("[data-back-title]").textContent = fullTitle;
  carousel.querySelector("[data-summary]").textContent = summary;
  cover.alt = `Cover of ${fullTitle}`;
  cover.src = `assets/${coverName}.webp`;
  count.textContent = `${twoDigits(currentIndex + 1)} / ${twoDigits(books.length)}`;
  dots.forEach((dot, index) => dot.setAttribute("aria-current", String(index === currentIndex)));

  purchase.querySelector("[data-purchase-title]").textContent = fullTitle;
  const kindleLink = purchase.querySelector("[data-kindle]");
  const paperbackLink = purchase.querySelector("[data-paperback]");
  kindleLink.href = amazonEdition(kindle);
  paperbackLink.href = amazonEdition(paperback);
  purchase.querySelector("[data-kindle-price]").textContent = prices[0];
  purchase.querySelector("[data-paperback-price]").textContent = prices[1];
  setFlipped(false);
}

previous.addEventListener("click", () => selectBook(currentIndex - 1));
next.addEventListener("click", () => selectBook(currentIndex + 1));
flipButton.addEventListener("click", () => setFlipped(!flipped));
coverButton.addEventListener("click", event => {
  if (suppressCoverClick && event.detail !== 0) {
    suppressCoverClick = false;
    return;
  }
  setFlipped(!flipped);
});

carousel.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    selectBook(currentIndex + (event.key === "ArrowRight" ? 1 : -1));
  }
});

swipeArea.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0 || event.target.closest(".round-control")) return;

  if (event.pointerType === "mouse") event.target.setPointerCapture(event.pointerId);

  suppressCoverClick = false;
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
});

swipeArea.addEventListener("pointerup", event => {
  if (gesture?.id !== event.pointerId) return;

  const horizontal = event.clientX - gesture.x;
  const vertical = event.clientY - gesture.y;
  gesture = undefined;

  if (Math.abs(horizontal) >= 38 && Math.abs(horizontal) > Math.abs(vertical) * 1.4) {
    suppressCoverClick = true;
    selectBook(currentIndex + (horizontal < 0 ? 1 : -1));
  }
});

swipeArea.addEventListener("pointercancel", () => {
  gesture = undefined;
});

coverButton.addEventListener("pointerdown", () => {
  suppressCoverClick = false;
});

updateBook();
for (const control of [coverButton, previous, next, carousel.querySelector("[data-controls]")]) {
  control.hidden = false;
}

// Keep this boundary aligned with the single-column profile styles.
const wideProfiles = window.matchMedia("(min-width: 70rem)");

for (const group of document.querySelectorAll("[data-profile-group]")) {
  const panelRow = group.querySelector(".profile-wide");
  const cards = [...group.querySelectorAll("details")];
  let displayedCard;

  function updateProfileLayout() {
    const wide = wideProfiles.matches;
    const selected = wide ? cards.find(card => card.open) : undefined;
    group.toggleAttribute("data-wide", wide);
    if (selected === displayedCard) return;

    const focused = document.activeElement;
    if (displayedCard) displayedCard.append(panelRow.firstElementChild);
    if (selected) panelRow.append(selected.querySelector(".profile-panel"));
    displayedCard = selected;
    panelRow.hidden = !selected;

    if (focused instanceof HTMLElement && focused.closest(".profile-panel")?.getClientRects().length) {
      focused.focus({ preventScroll: true });
    }
  }

  for (const card of cards) {
    card.addEventListener("toggle", () => {
      if (card.open) {
        for (const other of cards) {
          if (other !== card) other.open = false;
        }
      }
      updateProfileLayout();
    });
  }

  wideProfiles.addEventListener("change", updateProfileLayout);
  updateProfileLayout();
}

function openCharacterProfile(hash) {
  const profile = document.getElementById(hash.slice(1));
  if (profile?.matches("details.character")) profile.open = true;
}

document.querySelector("#dream-team").addEventListener("click", event => {
  const profileLink = event.target.closest('a[href^="#aster-"]');
  if (profileLink && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    openCharacterProfile(profileLink.hash);
  }
});

window.addEventListener("hashchange", () => openCharacterProfile(window.location.hash));
openCharacterProfile(window.location.hash);

const reviewDialog = document.querySelector("#review-title-dialog");
if (typeof reviewDialog?.showModal === "function") {
  const reviewTrigger = document.querySelector(".review-trigger");
  const reviewOptions = document.querySelector(".review-options");

  reviewDialog.append(reviewOptions.querySelector("ul"));
  reviewOptions.hidden = true;
  reviewDialog.hidden = false;
  reviewTrigger.hidden = false;

  reviewTrigger.addEventListener("click", () => reviewDialog.showModal());
  reviewDialog.addEventListener("click", event => {
    if (event.target !== reviewDialog) return;

    const { left, right, top, bottom } = reviewDialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) {
      reviewDialog.close();
    }
  });
}

// Keep the opening cover high priority, then warm the cache for the other selections.
window.addEventListener("load", () => {
  for (const entry of books.slice(1)) {
    const image = new Image();
    image.fetchPriority = "low";
    image.src = `assets/${entry.cover}.webp`;
  }
}, { once: true });
