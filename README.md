# Mea’s Aura

A fashion storefront: loading screen, animated landing page, Male and Female collections, a new-arrivals strip, and a hidden admin where you add tees, photos, sizes and prices.

**No build step. No Node needed to run it.** It is plain HTML, CSS and JavaScript in the `public/` folder, and it talks straight to **Supabase** (a Postgres database with sign-in and photo storage). Deploy it to Netlify (or Vercel) like any static site.

## 1. Set up Supabase (about 5 minutes)

1. Create a project at [supabase.com](https://supabase.com) and wait for it to finish setting up.
2. Open `supabase/setup.sql`. **Change `YOUR_EMAIL_HERE`** (section 2) to the email you will sign in with. Then in Supabase open **SQL Editor → New query**, paste the whole file and press **Run**. It creates the tables, the photo bucket and the permissions (everyone can look; only your email can add, edit or delete), and adds two sample tees. It is safe to run again.
3. Open **Authentication → Users → Add user → Create new user.** Use the same email, choose a password, and tick **Auto Confirm User**.
   - Optional but tidy: under **Authentication → Sign In / Providers**, turn off **Allow new users to sign up**. (Even without this, nobody but your email can change anything.)
4. Open **Project Settings → API** (or press the **Connect** button at the top). Copy the **Project URL** and the **anon public** key (newer projects call it the **publishable** key) into the two lines at the top of `public/js/data.js`.

Until step 4 is done the site shows two sample tees so you can preview the design.

## 2. Put it online

**Netlify:** drag the whole folder in, or connect the repo. `netlify.toml` already says: no build command, publish `public`. **Vercel** works too (`vercel.json`). For a quick local look, any static server will do, for example `npx serve public`, but remember the `/male`, `/female` and `/admin` addresses need the rewrites in `public/_redirects`, which Netlify and Vercel apply for you.

## 3. The admin

- Go to `yoursite.com/admin`. Nothing on the site links to it.
- Sign in with the admin email and password. Any other account is turned away, and the database itself refuses writes from anyone but that email.
- Add a tee: photo, who it is for (Male, Female or Both), name, price, sizes, an optional note. Edit it, mark it sold out, delete it.
- **Store settings:** your currency symbol and WhatsApp number (country code first, digits only, for example `2348012345678`). With a number set, every tee shows an "Order on WhatsApp" button with the tee, size and price filled in.
- **Contact us:** a second panel holds your email, phone, Instagram, TikTok, Facebook, X, address and opening hours. Socials accept `@handle`, a bare handle or a full `https://` link; anything else is refused. Whatever you fill in appears in the Contact section of the home page and as links in the footer of every page. Empty fields are simply hidden. Saved changes are live straight away.
- Delete the two sample tees once you have your own.

## Where things live

```
public/
  index.html, collection.html     the two public pages (/male and /female use collection.html)
  css/   base.css (colours and fonts in :root), site.css, lenis.css
  js/
    cart.js        the cart drawer, cart badge and the mobile menu
    data.js        Supabase connection and every read/write (settings at the top)
    common.js      loader, page-shift transition, smooth scroll, effects
    home.js, collection.js
    vendor/        GSAP, ScrollTrigger, SplitText, Lenis, Supabase client (saved locally, no CDN)
  admin/           login.html, editor.html, assets/
  images/          male.jpg and female.jpg (the two circle photos)
supabase/setup.sql  one-time database setup (tables, permissions, photo bucket, sample tees)
```

To change the two circle photos, replace `public/images/male.jpg` and `public/images/female.jpg`.

## The cart

- Every tee card has size buttons and **Add to cart**. The cart icon in the header shows how many items are inside and opens a drawer where shoppers change quantities, remove items and see the total.
- **Order on WhatsApp** sends the whole cart as one message (every tee, size, quantity and the total) to the number saved in Store settings. Without a number the button stays off.
- The cart is saved in the shopper’s browser. Each time it opens, prices are re-checked against your live store: changed prices update, and sold-out or deleted tees are flagged and blocked from checkout.
- The header is sticky, and on phones the links fold into a menu button.

## Contact us

- The home page has a **Contact** section (also in the nav and footer) with your details and a message form. The form has no server: it opens WhatsApp with the message ready to send, or your email app if no WhatsApp number is saved.
- **Already ran `setup.sql` before this update?** Open Supabase **SQL Editor**, paste `supabase/add-contact.sql` and press **Run** once. New projects only need `setup.sql`. Until you do, saving contact details in the admin will tell you to run it.

## The motion

- **Loader:** a tee outline draws itself, then the screen lifts away (first visit of a session only).
- **Page shift:** click Male or Female and five panels sweep up, the next page loads behind them, then they clear.
- **Cursor lattice:** a grid of squares in the hero lights up under your cursor and fades behind it.
- **Decoding text:** small labels and nav links unscramble out of static as they appear.
- **Travelling tee (desktop):** one large tee drifts down the page as you scroll and turns toward your cursor.
- Also: swinging tees on the line, a headline that rises letter by letter, a marquee that speeds up as you scroll, magnetic buttons, smooth scrolling. Everything switches off for people who ask their device for reduced motion.

## Libraries

- [GSAP](https://github.com/greensock/GSAP) (with ScrollTrigger and SplitText) and [Lenis](https://github.com/darkroomengineering/lenis) for animation and smooth scrolling.
- [supabase-js](https://github.com/supabase/supabase-js) for the backend.
- Effects ported from [React Bits](https://github.com/DavidHDev/react-bits) by David Haz (SplitText, Magnet, ScrollVelocity, CircularText, AnimatedContent). React Bits is MIT with a Commons Clause: use it inside this website, do not sell or redistribute the components on their own.
- The cursor lattice, decoding text and travelling tee are inspired by the "Artefakt" layer on [getlayers.ai](https://www.getlayers.ai/layer/artefakt). They are written from scratch for this site.

## Notes

- The project URL and anon key in `data.js` are safe to be public. Never paste the **service_role** key anywhere in this project.
- Supabase's free plan pauses a project after about a week with no activity. If the shop ever shows "Could not reach Supabase", open the dashboard and restore the project.
- To add a second admin later, run `insert into public.admins (email) values ('their@email.com');` in the SQL editor and create their user in Authentication.
