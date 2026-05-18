const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");
const app = JSON.parse(read("app.json"));

const requiredPages = [
  "pages/ad/ad",
  "pages/home/home",
  "pages/map/map",
  "pages/routes/routes",
  "pages/category/category",
  "pages/detail/detail",
  "pages/activity/activity",
  "pages/booking-form/booking-form",
  "pages/profile/profile",
  "pages/user-bookings/user-bookings",
  "pages/user-routes/user-routes",
  "pages/user-checkins/user-checkins",
  "pages/user-reviews/user-reviews",
  "pages/user-support/user-support",
  "pages/user-feedback/user-feedback",
  "pages/user-about/user-about"
  
];

for (const page of requiredPages) {
  if (!app.pages.includes(page)) {
    throw new Error(`app.json missing page: ${page}`);
  }

  for (const ext of ["js", "json", "wxml", "wxss"]) {
    const file = `${page}.${ext}`;
    if (!fs.existsSync(path.join(root, file))) {
      throw new Error(`missing page file: ${file}`);
    }
  }
}

const homeWxss = read("pages/home/home.wxss");
if (!/\.hero__actions\s*{[^}]*justify-content:\s*center;/s.test(homeWxss)) {
  throw new Error("hero action buttons must be centered");
}

if (!/\.primary-action,\s*\.ghost-action\s*{[^}]*flex:\s*1;/s.test(homeWxss)) {
  throw new Error("hero action buttons must share stable width");
}

const homeJs = read("pages/home/home.js");
const profileJs = read("pages/profile/profile.js");
const jsWithNavigation = `${homeJs}\n${profileJs}`;
const navigateTargets = [...jsWithNavigation.matchAll(/url:\s*[`"]([^`"]+)[`"]/g)].map((match) =>
  match[1].replace(/^\//, "").split("?")[0]
);

for (const target of navigateTargets) {
  if (!app.pages.includes(target)) {
    throw new Error(`navigateTo target is not registered: ${target}`);
  }
}

if (!app.tabBar || !Array.isArray(app.tabBar.list)) {
  throw new Error("app.json missing tabBar");
}

const tabPages = app.tabBar.list.map((item) => item.pagePath);
for (const tabPage of ["pages/home/home", "pages/profile/profile"]) {
  if (!tabPages.includes(tabPage)) {
    throw new Error(`tabBar missing page: ${tabPage}`);
  }
}

for (const item of app.tabBar.list) {
  for (const field of ["iconPath", "selectedIconPath"]) {
    if (!item[field] || !fs.existsSync(path.join(root, item[field]))) {
      throw new Error(`tabBar icon missing: ${item[field] || field}`);
    }
  }
}

const profileWxml = read("pages/profile/profile.wxml");
if (!profileWxml.includes("微信一键登录") || !profileJs.includes("我的预约")) {
  throw new Error("profile page must include login and user entry content");
}

for (const target of [
  "pages/user-bookings/user-bookings",
  "pages/user-routes/user-routes",
  "pages/user-checkins/user-checkins",
  "pages/user-reviews/user-reviews",
  "pages/user-support/user-support",
  "pages/user-feedback/user-feedback",
  "pages/user-about/user-about"
]) {
  if (!navigateTargets.includes(target)) {
    throw new Error(`profile page missing navigation to: ${target}`);
  }
}

const mapJs = read("pages/map/map.js");
if (!mapJs.includes("filteredPoints") || !mapJs.includes("filterPoints")) {
  throw new Error("map page must distinguish service facility filters");
}

const routesJs = read("pages/routes/routes.js");
if (!routesJs.includes("wx.setStorageSync(\"myRoutes\"") || !routesJs.includes("used")) {
  throw new Error("routes page must record used routes");
}

const activityJs = read("pages/activity/activity.js");
if (!activityJs.includes("booking-form") || !activityJs.includes("used")) {
  throw new Error("activity page must route reservations through booking form");
}

const bookingsJs = read("pages/user-bookings/user-bookings.js");
if (!bookingsJs.includes("splice") || !bookingsJs.includes("已取消")) {
  throw new Error("booking page must cancel and remove booking records");
}

const userRoutesJs = read("pages/user-routes/user-routes.js");
if (!userRoutesJs.includes("wx.getStorageSync(\"myRoutes\"") || !userRoutesJs.includes("splice")) {
  throw new Error("user routes page must read and remove route records");
}

const reviewsWxml = read("pages/user-reviews/user-reviews.wxml");
const reviewsJs = read("pages/user-reviews/user-reviews.js");
if (!reviewsWxml.includes("textarea") || !reviewsJs.includes("onSubmitReview")) {
  throw new Error("reviews page must provide review input");
}

const homeWxml = read("pages/home/home.wxml");
if (!homeWxml.includes("rating-stars") || homeWxml.includes("★ {{item.score}}")) {
  throw new Error("home page must render proportional five-star ratings");
}

if (!reviewsWxml.includes("rating-stars") || reviewsWxml.includes("★ {{item.score}}")) {
  throw new Error("reviews page must render proportional five-star ratings");
}

const homeJsForRating = read("pages/home/home.js");
if (!homeJsForRating.includes("starFills") || !homeJsForRating.includes("\"80%\"")) {
  throw new Error("home page must use per-star fills to distinguish 4.8 from 5.0");
}

if (!homeJs.includes("booking-form") || !homeJs.includes("onShow()") || !homeJs.includes("used")) {
  throw new Error("home page activities must route through booking form and mirror booking state");
}

const bookingFormJs = read("pages/booking-form/booking-form.js");
const bookingFormWxml = read("pages/booking-form/booking-form.wxml");
if (!bookingFormJs.includes("phone") || !bookingFormJs.includes("wx.setStorageSync(\"myBookings\"")) {
  throw new Error("booking form must collect phone and save booking records");
}

if (!bookingFormJs.includes("onPeopleDecrease") || !bookingFormJs.includes("onPeopleIncrease") || bookingFormWxml.includes("slider")) {
  throw new Error("booking form must use stepper controls instead of slider");
}

const detailJs = read("pages/detail/detail.js");
const detailWxml = read("pages/detail/detail.wxml");
if (!detailJs.includes("farm-sweet-potato") || !detailJs.includes("直播预告") || !detailJs.includes("短剧看点") || !detailWxml.includes("action-tile")) {
  throw new Error("farm detail page must provide a richer product feature layout");
}
const adJs =read("pages/ad/ad.js")
const adWxml = read("pages/ad/ad.wxml");
if (!adJs.includes("countdown") || !adJs.includes("reLaunch") || !adWxml.includes("跳过")) {
  throw new Error("ad page must provide countdown skip and auto redirect");
}
console.log("miniapp validation passed");
