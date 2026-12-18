'use client';
// 메인 배너. 넘기는 건 브라우저 scroll-snap 에 맡기고 여기선 자동 넘김 + 점만 관리
// slides: [{ key, eyebrow, title, desc, image, href, onClick, icon, tone }]

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from './Icon';

const INTERVAL = 4500;

export default function HeroSlider({ slides, label = '추천 배너' }) {
  const track = useRef(null);
  const [index, setIndex] = useState(0);
  const paused = useRef(false);
  const n = slides.length;

  const go = useCallback((i) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
  }, []);

  // 스크롤 위치로 현재 장 계산. 손으로 넘겨도 점이 따라옴
  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(Math.max(0, Math.min(n - 1, i)));
  };

  useEffect(() => {
    if (n < 2) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => {
      if (paused.current || document.hidden) return;
      go((index + 1) % n);
    }, INTERVAL);
    return () => clearInterval(id);
  }, [index, n, go]);

  // 슬라이드 수가 줄면 범위 밖 index 정리
  useEffect(() => {
    if (index > n - 1) setIndex(0);
  }, [n, index]);

  const hold = (v) => () => {
    paused.current = v;
  };

  return (
    <section className="hero" aria-roledescription="carousel" aria-label={label}>
      <div
        ref={track}
        className="hero-track"
        onScroll={onScroll}
        onPointerEnter={hold(true)}
        onPointerLeave={hold(false)}
        onTouchStart={hold(true)}
        onTouchEnd={hold(false)}
        onFocus={hold(true)}
        onBlur={hold(false)}
      >
        {slides.map((s, i) => (
          <Slide key={s.key} slide={s} pos={`${i + 1} / ${n}`} hidden={i !== index} />
        ))}
      </div>
      {n > 1 && (
        <>
          <span className="hero-count num" aria-hidden>
            {index + 1} / {n}
          </span>
          <div className="hero-dots">
            {slides.map((s, i) => (
              <button key={s.key} type="button" aria-label={`${i + 1}번째 배너`} aria-current={i === index} onClick={() => go(i)} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function Slide({ slide, pos, hidden }) {
  const body = (
    <>
      {slide.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={slide.image} alt="" />
      ) : (
        <div className="hero-ph ph-art" data-tone={slide.tone}>
          <Icon name={slide.icon ?? 'landscape'} size={72} />
        </div>
      )}
      <div className="hero-copy">
        {slide.eyebrow && <p className="hero-eyebrow">{slide.eyebrow}</p>}
        <p className="hero-title">{slide.title}</p>
        {slide.desc && <p className="hero-desc">{slide.desc}</p>}
      </div>
    </>
  );
  const common = { className: 'hero-slide', 'aria-roledescription': 'slide', 'aria-label': pos, tabIndex: hidden ? -1 : 0 };
  if (slide.href) return <Link href={slide.href} {...common}>{body}</Link>;
  return (
    <button type="button" {...common} onClick={slide.onClick}>
      {body}
    </button>
  );
}
