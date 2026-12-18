// 4열 퀵 메뉴. items: [{ key, label, icon, href, tone }]
import Link from 'next/link';
import Icon from './Icon';

export default function QuickMenu({ items }) {
  return (
    <nav className="quick" aria-label="바로가기">
      {items.map((it) => (
        <Link key={it.key} href={it.href} className="quick-item" data-tone={it.tone}>
          <span className="quick-icon">
            <Icon name={it.icon} />
          </span>
          {it.label}
        </Link>
      ))}
    </nav>
  );
}
