import { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { useLanguage } from '../LanguageContext';
import './Artists.css';

export default function Artists() {
  const { t } = useLanguage();

  const [artists, setArtists] = useState([]);
  const [selected, setSelected] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fallbackImage = `${import.meta.env.BASE_URL}images/hero.jpg`;

  const colors = ['#EBCBD6', '#D8CCE8', '#E8DCCF'];

  const specialties = {
    Landscape: t('Landscape', 'مناظر طبيعية'),
    Abstract: t('Abstract', 'فن تجريدي'),
    Classic: t('Classic', 'فن كلاسيكي'),
    Portrait: t('Portrait', 'رسم شخصي'),
    'Digital Art': t('Digital Art', 'فن رقمي'),
    'Visual Artist': t('Visual Artist', 'فنان تشكيلي'),
  };

  function displayName(name) {
    return name === 'Artora Artist' ? t('Artora Artist', 'فنان أرتورا') : name;
  }

  function displayBio(bio) {
    return (
      bio ||
      t(
        'A member of the Artora creative community.',
        'عضو في مجتمع أرتورا الإبداعي.'
      )
    );
  }

  useEffect(() => {
    loadArtists();
  }, []);

  async function loadArtists() {
    setLoading(true);
    setError('');

    try {
      const profilesResult = await supabase
        .from('profiles')
        .select('id, name, bio, avatar_url')
        .eq('role', 'artist')
        .order('name');

      if (profilesResult.error) {
        throw profilesResult.error;
      }

      const artworksResult = await supabase
        .from('artworks')
        .select('id, artist_id, title, category, image_url')
        .eq('status', 'published')
        .order('created_at', { ascending: false });

      if (artworksResult.error) {
        throw artworksResult.error;
      }

      const artworks = artworksResult.data || [];

      const result = (profilesResult.data || []).map((artist, index) => {
        const collection = artworks.filter(
          (art) => art.artist_id === artist.id
        );

        const name = artist.name?.trim() || 'Artora Artist';

        return {
          ...artist,
          name,

          initials: name
            .split(/\s+/)
            .slice(0, 2)
            .map((word) => word[0])
            .join('')
            .toUpperCase(),

          specialty: collection[0]?.category || 'Visual Artist',

          bio: artist.bio || '',

          image: collection[0]?.image_url || fallbackImage,

          color: colors[index % colors.length],
          collection,
        };
      });

      setArtists(result);
    } catch (error) {
      setError(error.message);
    } finally {
      setLoading(false);
    }
  }

  const filtered = artists.filter((artist) =>
    `${artist.name} ${displayName(artist.name)} ${artist.specialty} ${
      specialties[artist.specialty] || ''
    }`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <main className="artists-page">
      <section className="artists-heading">
        <span>{t('THE PEOPLE BEHIND THE ART', 'المبدعون خلف الفن')}</span>

        <h1>{t('Meet our artists.', 'تعرّف على فنانينا.')}</h1>

        <p>
          {t(
            'Discover talented creators and their unique stories.',
            'اكتشف الفنانين الموهوبين وقصصهم الملهمة.'
          )}
        </p>
      </section>

      <input
        className="artists-search"
        type="search"
        placeholder={t('Search artists...', 'ابحث عن فنان...')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {loading && (
        <p className="artists-empty">
          {t('Loading artists...', 'جارٍ تحميل الفنانين...')}
        </p>
      )}

      {error && (
        <div className="artists-empty">
          <p>{error}</p>

          <button className="primary-btn" onClick={loadArtists}>
            {t('Try again', 'إعادة المحاولة')}
          </button>
        </div>
      )}

      {!loading && !error && (
        <div className="artists-grid">
          {filtered.map((artist) => (
            <article className="artist-card" key={artist.id}>
              <img
                className="artist-cover"
                src={artist.image}
                alt={t('Artwork sample', 'نموذج من الأعمال الفنية')}
                loading="lazy"
              />

              <div
                className="artist-avatar"
                style={{
                  background: artist.color,
                  overflow: 'hidden',
                }}
              >
                {artist.avatar_url ? (
                  <img
                    src={artist.avatar_url}
                    alt={artist.name}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  artist.initials
                )}
              </div>

              <div className="artist-info">
                <h2>{displayName(artist.name)}</h2>

                <span>{specialties[artist.specialty] || artist.specialty}</span>

                <p>{displayBio(artist.bio)}</p>

                <small>
                  {t(
                    `${artist.collection.length} published artworks`,
                    `عدد الأعمال المنشورة: ${artist.collection.length}`
                  )}
                </small>

                <button
                  className="primary-btn"
                  onClick={() => setSelected(artist)}
                >
                  {t('View profile', 'عرض الملف الشخصي')}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <p className="artists-empty">
          {t('No artists found.', 'لا يوجد فنانون مطابقون للبحث.')}
        </p>
      )}

      {selected && (
        <div className="artist-overlay" onClick={() => setSelected(null)}>
          <div
            className="artist-modal"
            role="dialog"
            aria-modal="true"
            aria-label={displayName(selected.name)}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="artist-close"
              aria-label={t('Close profile', 'إغلاق الملف الشخصي')}
              onClick={() => setSelected(null)}
            >
              ×
            </button>

            <div
              className="artist-profile-avatar"
              style={{
                background: selected.color,
                overflow: 'hidden',
              }}
            >
              {selected.avatar_url ? (
                <img
                  src={selected.avatar_url}
                  alt={selected.name}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              ) : (
                selected.initials
              )}
            </div>

            <h1>{displayName(selected.name)}</h1>

            <p>{specialties[selected.specialty] || selected.specialty}</p>

            <h3>{t('About the artist', 'نبذة عن الفنان')}</h3>

            <p>{displayBio(selected.bio)}</p>

            <h3>{t('Published artworks', 'الأعمال الفنية المنشورة')}</h3>

            {selected.collection.length === 0 && (
              <p>
                {t(
                  'No published artworks yet.',
                  'لا توجد أعمال فنية منشورة بعد.'
                )}
              </p>
            )}

            {selected.collection.map((art) => (
              <div key={art.id}>
                <img
                  className="artist-featured"
                  src={art.image_url || fallbackImage}
                  alt={art.title}
                />

                <p>{art.title}</p>
              </div>
            ))}

            <a className="primary-btn" href="#gallery">
              {t('Explore gallery', 'استكشف المعرض')}
            </a>
          </div>
        </div>
      )}
    </main>
  );
}
