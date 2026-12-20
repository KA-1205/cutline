import Link from 'next/link';
import {
  FEATURE_GROUPS,
  FEATURES_CTA_LABEL,
  FEATURES_SECTION_HEADING,
  FEATURES_SECTION_INTRO,
} from '@/lib/features';

export function FeaturesSection() {
  return (
    <section id="features" className="features-section" aria-labelledby="features-heading">
      <div className="features-head">
        <h2 id="features-heading" className="features-title">
          {FEATURES_SECTION_HEADING}
        </h2>
        <p className="features-intro">{FEATURES_SECTION_INTRO}</p>
      </div>

      <div className="features-groups">
        {FEATURE_GROUPS.map((group) => (
          <div key={group.id} className="features-group">
            <h3 className="features-group-title">{group.title}</h3>
            <ul className="features-list">
              {group.items.map((item) => (
                <li key={item.id} className="feature-card">
                  <span className="feature-badge" aria-hidden="true">
                    {item.number}
                  </span>
                  <h4 className="feature-card-title">{item.title}</h4>
                  <p className="feature-card-desc">{item.description}</p>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="features-cta-wrap">
        <Link className="btn btn-primary hero-go" href="/try">
          {FEATURES_CTA_LABEL}
        </Link>
      </div>
    </section>
  );
}
