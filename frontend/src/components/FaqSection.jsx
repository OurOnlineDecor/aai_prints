import { useState } from 'react';
import { ChevronDown, HelpCircle } from 'lucide-react';
import './FaqSection.css';

/**
 * Accessible FAQ accordion section designed for AEO / GEO visibility.
 * First question opens by default so answer engines and shoppers see an immediate answer.
 */
export default function FaqSection({
  sectionId = 'faq',
  eyebrow = 'FREQUENTLY ASKED QUESTIONS',
  title = 'Everything you need to know',
  subtitle = 'Clear answers on customization, 2-day dispatch, 3-day returns, and wholesale GST orders.',
  faqs = [],
  variant = 'default',
}) {
  const [openIndex, setOpenIndex] = useState(0);

  if (!Array.isArray(faqs) || faqs.length === 0) return null;

  const toggleIndex = (idx) => {
    setOpenIndex((prev) => (prev === idx ? -1 : idx));
  };

  return (
    <section
      id={sectionId}
      className={`faq-section ${variant === 'b2b' ? 'faq-section--b2b' : ''}`}
      aria-labelledby={`${sectionId}-heading`}
    >
      <div className="faq-container">
        <div className="faq-header">
          <span className="faq-eyebrow">
            <HelpCircle size={13} aria-hidden="true" />
            {eyebrow}
          </span>
          <h2 id={`${sectionId}-heading`} className="faq-title">
            {title}
          </h2>
          {subtitle && <p className="faq-subtitle">{subtitle}</p>}
        </div>

        <div className="faq-list">
          {faqs.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `${sectionId}-panel-${idx}`;
            const buttonId = `${sectionId}-btn-${idx}`;

            return (
              <div
                key={item.question}
                className={`faq-item ${isOpen ? 'is-open' : ''}`}
              >
                <h3 className="faq-question-heading">
                  <button
                    id={buttonId}
                    type="button"
                    className="faq-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleIndex(idx)}
                  >
                    <span className="faq-question-text">{item.question}</span>
                    <ChevronDown
                      size={18}
                      className="faq-chevron"
                      aria-hidden="true"
                    />
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className="faq-panel"
                  hidden={!isOpen}
                >
                  <p className="faq-answer">{item.answer}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
