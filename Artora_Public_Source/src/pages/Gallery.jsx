import { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { useLanguage } from '../LanguageContext';
import './Gallery.css';

export default function Gallery({ onAddToCart }) {
  const { t, isArabic } = useLanguage();

  const [artworks, setArtworks] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('default');
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const categories = {
    All: t('All categories', 'جميع التصنيفات'),
    Abstract: t('Abstract', 'فن تجريدي'),
    Landscape: t('Landscape', 'مناظر طبيعية'),
    Classic: t('Classic', 'فن كلاسيكي'),
    Portrait: t('Portrait', 'رسم شخصي'),
    'Digital Art': t('Digital Art', 'فن رقمي'),
  };

  function formatPrice(price) {
    return isArabic
      ? `${Number(price).toFixed(2)} ر.س`
      : `SAR ${Number(price).toFixed(2)}`;
  }

  function artistName(name) {
    return name === 'Independent artist'
      ? t('Independent artist', 'فنان مستقل')
      : name;
  }

  useEffect(() => {
    loadArtworks();
  }, []);

  async function loadArtworks() {
    setLoading(true);
    setError('');

    try {
      const { data, error } = await supabase
        .from('artworks')
        .select('*')
        .eq('status', 'published')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const ids = [...new Set((data || []).map((art) => art.artist_id))];

      let artists = [];

      if (ids.length) {
        const result = await supabase
          .from('profiles')
          .select('id, name')
          .in('id', ids);

        if (result.error) throw result.error;

        artists = result.data || [];
      }

      setArtworks(
        (data || []).map((art) => ({
          ...art,
          artist:
            artists.find((person) => person.id === art.artist_id)?.name ||
            'Independent artist',
          price: Number(art.price),
          image: art.image_url,
        }))
      );
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  const filtered = artworks
    .filter((art) =>
      `${art.title} ${art.artist} ${categories[art.category] || art.category}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
    .filter((art) => category === 'All' || art.category === category)
    .sort((a, b) => {
      if (sort === 'low') return a.price - b.price;
      if (sort === 'high') return b.price - a.price;
      return 0;
    });

  const fallbackImage = `${import.meta.env.BASE_URL}images/hero.jpg`;

  return (
    <main className="gallery-page">
      <section className="gallery-heading">
        <span>{t('THE ARTORA COLLECTION', 'مجموعة أرتورا الفنية')}</span>

        <h1>
          {t('Find your next masterpiece.', 'اكتشف تحفتك الفنية القادمة.')}
        </h1>

        <p>
          {t(
            'Explore beautiful artwork from talented artists.',
            'استكشف أعمالًا فنية جميلة من فنانين موهوبين.'
          )}
        </p>
      </section>

      <div className="gallery-controls">
        <input
          type="search"
          placeholder={t(
            'Search artworks or artists...',
            'ابحث عن لوحة أو فنان...'
          )}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select value={category} onChange={(e) => setCategory(e.target.value)}>
          {Object.entries(categories).map(([value, label]) => (
            <option value={value} key={value}>
              {label}
            </option>
          ))}
        </select>

        <select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="default">
            {t('Latest artworks', 'أحدث اللوحات')}
          </option>

          <option value="low">
            {t('Price: Low to High', 'السعر: من الأقل إلى الأعلى')}
          </option>

          <option value="high">
            {t('Price: High to Low', 'السعر: من الأعلى إلى الأقل')}
          </option>
        </select>
      </div>

      {loading && (
        <div className="gallery-empty">
          <p>{t('Loading artworks...', 'جارٍ تحميل اللوحات...')}</p>
        </div>
      )}

      {error && (
        <div className="gallery-empty">
          <h2>{t('Unable to load artworks', 'تعذر تحميل اللوحات')}</h2>

          <p>{error}</p>

          <button className="primary-btn" onClick={loadArtworks}>
            {t('Try again', 'إعادة المحاولة')}
          </button>
        </div>
      )}

      {!loading && !error && (
        <>
          <p className="gallery-count">
            {t(
              `${filtered.length} artworks found`,
              `عدد اللوحات: ${filtered.length}`
            )}
          </p>

          <div className="gallery-grid">
            {filtered.map((art) => (
              <article className="gallery-card" key={art.id}>
                <button
                  className="gallery-image-button"
                  onClick={() => setSelected(art)}
                >
                  <img
                    src={art.image_url || fallbackImage}
                    alt={art.title}
                    loading="lazy"
                  />
                </button>

                <div className="gallery-info">
                  <span className="gallery-category">
                    {categories[art.category] || art.category}
                  </span>

                  <h2>{art.title}</h2>

                  <p>
                    {t('By', 'بواسطة')} {artistName(art.artist)}
                  </p>

                  <strong>{formatPrice(art.price)}</strong>

                  <button
                    className="gallery-add"
                    onClick={() => onAddToCart?.(art)}
                    disabled={!onAddToCart}
                  >
                    {t('Add to cart', 'أضف إلى السلة')}
                  </button>
                </div>
              </article>
            ))}
          </div>

          {filtered.length === 0 && (
            <div className="gallery-empty">
              <h2>{t('No artworks found', 'لا توجد لوحات')}</h2>

              <p>
                {artworks.length === 0
                  ? t(
                      'Our collection is waiting for its first artwork.',
                      'بانتظار إضافة الأعمال الفنية إلى معرضنا.'
                    )
                  : t(
                      'Try a different search or category.',
                      'جرّب البحث بكلمات أخرى أو اختر تصنيفًا مختلفًا.'
                    )}
              </p>

              <button
                className="primary-btn"
                onClick={() => {
                  setSearch('');
                  setCategory('All');
                  setSort('default');
                }}
              >
                {t('Clear filters', 'إعادة ضبط الفلاتر')}
              </button>
            </div>
          )}
        </>
      )}

      {selected && (
        <div className="gallery-overlay" onClick={() => setSelected(null)}>
          <div
            className="gallery-modal"
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="gallery-close"
              aria-label={t('Close', 'إغلاق')}
              onClick={() => setSelected(null)}
            >
              ×
            </button>

            <img
              src={selected.image_url || fallbackImage}
              alt={selected.title}
            />

            <h2>{selected.title}</h2>

            <p>
              {t('By', 'بواسطة')} {artistName(selected.artist)}
            </p>

            <p>{categories[selected.category] || selected.category}</p>

            <p>{selected.description}</p>

            <h3>{formatPrice(selected.price)}</h3>

            <button
              className="primary-btn"
              disabled={!onAddToCart}
              onClick={() => {
                onAddToCart?.(selected);
                setSelected(null);
              }}
            >
              {t('Add to cart', 'أضف إلى السلة')}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
