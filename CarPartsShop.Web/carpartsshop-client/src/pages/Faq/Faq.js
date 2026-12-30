import { useMemo, useState } from "react";
import { Container, Accordion, Form, InputGroup, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsSearch,
  BsQuestionCircle,
  BsXCircle,
  BsArrowRight,
  BsCreditCard2Front,
  BsTruck,
  BsShieldCheck,
  BsCarFront,
  BsTag,
} from "react-icons/bs";
import { useI18n } from "../../context/I18nContext";

const FAQ_DATA = {
  en: [
    {
      id: "orders",
      title: "Orders & Demo Payments",
      Icon: BsCreditCard2Front,
      items: [
        {
          q: "Are card payments real on this storefront?",
          a: "No. This storefront runs in simulation/demo mode. Choosing 'Demo Card' lets you preview an interactive 3D card checkout flow without any real charge or stored card details.",
        },
        {
          q: "How do I track my order after checkout?",
          a: "Visit the Track Order page (/track) and enter your Order ID and email address. Registered customers can also inspect full history, timelines, and printable invoices under Account → Orders.",
        },
        {
          q: "Can I print or save a PDF invoice?",
          a: "Yes. Open any order in Account → Orders and click 'Print / Save PDF' to generate a clean, branded Silver Star Parts A4 invoice.",
        },
      ],
    },
    {
      id: "shipping",
      title: "Shipping & Returns",
      Icon: BsTruck,
      items: [
        {
          q: "What delivery options are available?",
          a: "We offer Standard Delivery (estimated 3–5 business days) and Express Courier (priority 1–2 business days). Orders placed before 15:00 EET are dispatched the same business day.",
        },
        {
          q: "What is your return policy?",
          a: "Unused parts in original, undamaged packaging may be returned within 14 days of delivery for a full refund or exchange.",
        },
      ],
    },
    {
      id: "warranty",
      title: "Warranty & OEM Specs",
      Icon: BsShieldCheck,
      items: [
        {
          q: "Where can I check brand, OEM number, and warranty?",
          a: "Every product detail page includes a Specifications table listing the Brand, OEM Number, SKU, Warranty duration (in months), and Vehicle Compatibility.",
        },
        {
          q: "Can I compare similar parts side by side?",
          a: "Yes! Click the Compare icon on up to 3 product cards to open the sticky bottom Compare Bar and view specs, ratings, pricing, and stock side by side.",
        },
      ],
    },
    {
      id: "fitment",
      title: "Vehicle Fitment & My Garage",
      Icon: BsCarFront,
      items: [
        {
          q: "How does 'My Garage' work?",
          a: "Save your car’s make, model, year, and engine in My Garage. Every product card and detail page will automatically display whether a part fits your active vehicle, is universal, or is for a different model.",
        },
        {
          q: "Do I need an account to save a vehicle or wishlist?",
          a: "Guests can save vehicles and wishlist items in their browser right away. When you sign in, saved items merge automatically with your account.",
        },
        {
          q: "What if a part is out of stock?",
          a: "Open the product page and enter your email in the 'Notify Me' box to register a simulated back-in-stock alert.",
        },
      ],
    },
    {
      id: "promos",
      title: "Promo Codes & Bundles",
      Icon: BsTag,
      items: [
        {
          q: "Which demo promo codes can I try?",
          a: "Try WELCOME10 (10% off), GARAGE15 (15% off), or VIP20 (20% off) inside your Cart or Checkout Order Summary.",
        },
        {
          q: "How do Service Kits / Bundles save money?",
          a: "Service Kits group matched maintenance parts together with a package discount. Click 'Add Kit to Cart' on /bundles to add all included parts in one click.",
        },
      ],
    },
  ],
  bg: [
    {
      id: "orders",
      title: "Поръчки и демо плащания",
      Icon: BsCreditCard2Front,
      items: [
        {
          q: "Реални ли са плащанията с карта в този магазин?",
          a: "Не. Онлайн магазинът работи в симулационен/демо режим. Опцията 'Демо карта' показва интерактивна 3D карта без реално таксуване и без съхранение на картови данни.",
        },
        {
          q: "Как да проследя поръчката си?",
          a: "Отворете страницата Проследи поръчка (/track) и въведете номера на поръчката и имейл адреса си. Регистрираните клиенти виждат пълна история и фактури в Профил → Поръчки.",
        },
        {
          q: "Мога ли да разпечатам или запазя PDF фактура?",
          a: "Да. Отворете всяка поръчка в Профил → Поръчки и натиснете 'Печат / Запази PDF' за чиста A4 фактура на Silver Star Parts.",
        },
      ],
    },
    {
      id: "shipping",
      title: "Доставка и връщане",
      Icon: BsTruck,
      items: [
        {
          q: "Какви опции за доставка предлагате?",
          a: "Предлагаме Стандартна доставка (3–5 работни дни) и Експресен куриер (1–2 работни дни). Поръчки, направени до 15:00 EET, се изпращат в същия работен ден.",
        },
        {
          q: "Каква е политиката за връщане?",
          a: "Неизползвани части в оригинална неповредена опаковка могат да бъдат върнати до 14 дни от доставката.",
        },
      ],
    },
    {
      id: "warranty",
      title: "Гаранция и OEM спецификации",
      Icon: BsShieldCheck,
      items: [
        {
          q: "Къде мога да видя марка, OEM номер и гаранция?",
          a: "Всяка страница на продукт съдържа таблица със спецификации: марка, OEM номер, SKU код, гаранция в месеци и съвместимост с автомобил.",
        },
        {
          q: "Мога ли да сравнявам части една до друга?",
          a: "Да! Изберете до 3 части чрез бутона Сравни, за да отворите лентата за сравнение и да прегледате цени, параметри, оценки и наличности.",
        },
      ],
    },
    {
      id: "fitment",
      title: "Съвместимост и Моят гараж",
      Icon: BsCarFront,
      items: [
        {
          q: "Как работи 'Моят гараж'?",
          a: "Запазете марка, модел, година и двигател на автомобила си в Моят гараж. Всяка карта и продуктова страница автоматично ще показва дали частта пасва на активната ви кола.",
        },
        {
          q: "Трябва ли ми акаунт за любими и гараж?",
          a: "Гостите могат да запазват автомобили и любими части директно в браузъра. При вход те се обединяват автоматично с профила ви.",
        },
        {
          q: "Какво да направя, ако частта е изчерпана?",
          a: "Отворете страницата на продукта и въведете имейла си в полето 'Уведоми ме', за да заявите известие при нова наличност.",
        },
      ],
    },
    {
      id: "promos",
      title: "Промо кодове и комплекти",
      Icon: BsTag,
      items: [
        {
          q: "Кои демо промо кодове мога да пробвам?",
          a: "Можете да тествате WELCOME10 (-10%), GARAGE15 (-15%) или VIP20 (-20%) в Количката или при Поръчка.",
        },
        {
          q: "Как спестявам със сервизните комплекти?",
          a: "Комплектите обединяват съвместими части за обслужване с пакетна отстъпка. Натиснете 'Добави комплекта' в /bundles, за да добавите всичко с един клик.",
        },
      ],
    },
  ],
};

export default function Faq() {
  const { t, lang } = useI18n();
  const [query, setQuery] = useState("");

  const groups = FAQ_DATA[lang === "bg" ? "bg" : "en"];

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (it) =>
            it.q.toLowerCase().includes(q) ||
            it.a.toLowerCase().includes(q) ||
            g.title.toLowerCase().includes(q)
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, query]);

  return (
    <div className="faq-page">
      <section className="hero-obsidian py-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <div className="animate-fade-up" style={{ maxWidth: 660 }}>
            <div className="hero-eyebrow mb-3">
              <span className="hero-eyebrow-dot" aria-hidden="true" />
              {t("faq.eyebrow")}
            </div>
            <h1 className="hero-title mb-2" style={{ fontSize: "clamp(1.9rem, 3.8vw, 2.8rem)" }}>
              {t("faq.title1")} <span className="hero-title-accent">{t("faq.title2")}</span>
            </h1>
            <p className="hero-subtitle mb-4">{t("faq.subtitle")}</p>

            <InputGroup className="hero-search-form" style={{ maxWidth: 480 }}>
              <InputGroup.Text className="bg-transparent border-0 text-white-50">
                <BsSearch size={15} />
              </InputGroup.Text>
              <Form.Control
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("faq.searchPlaceholder")}
                aria-label={t("faq.searchPlaceholder")}
              />
              {query && (
                <Button
                  type="button"
                  variant="link"
                  className="text-white-50 px-2"
                  onClick={() => setQuery("")}
                  aria-label={t("common.clear")}
                >
                  <BsXCircle size={16} />
                </Button>
              )}
            </InputGroup>
          </div>
        </Container>
      </section>

      <Container fluid="xl" className="px-3 px-md-4 py-5" style={{ maxWidth: 940 }}>
        {filteredGroups.length === 0 ? (
          <div className="empty-state mx-auto" style={{ maxWidth: 500 }}>
            <div className="empty-state-icon">
              <BsQuestionCircle size={26} />
            </div>
            <h2 className="h5 fw-bold mb-1">{t("faq.emptyTitle")}</h2>
            <p className="text-muted small mb-3">{t("faq.emptyText")}</p>
            <Button variant="outline-primary" size="sm" onClick={() => setQuery("")}>
              {t("common.clear")}
            </Button>
          </div>
        ) : (
          <div className="vstack gap-4">
            {filteredGroups.map(({ id, title, Icon, items }) => (
              <section key={id} className="surface-card p-3 p-md-4">
                <div className="d-flex align-items-center gap-2 mb-3">
                  <span className="rv-icon-box">
                    <Icon size={16} />
                  </span>
                  <h2 className="h5 fw-bold mb-0">{title}</h2>
                </div>

                <Accordion defaultActiveKey="0" flush className="faq-accordion">
                  {items.map((it, idx) => (
                    <Accordion.Item key={it.q} eventKey={String(idx)}>
                      <Accordion.Header>{it.q}</Accordion.Header>
                      <Accordion.Body className="text-secondary small" style={{ lineHeight: 1.65 }}>
                        {it.a}
                      </Accordion.Body>
                    </Accordion.Item>
                  ))}
                </Accordion>
              </section>
            ))}
          </div>
        )}

        <div className="surface-card p-4 mt-5 d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <div className="fw-bold">{t("faq.stillNeedHelp")}</div>
            <div className="text-muted small">{t("faq.stillNeedHelpSub")}</div>
          </div>
          <Button as={Link} to="/contact" className="btn-brand px-4 rounded-pill">
            {t("home.contactUs")} <BsArrowRight className="ms-1" />
          </Button>
        </div>
      </Container>
    </div>
  );
}
