import { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { useLanguage } from '../LanguageContext';
import './Dashboard.css';

export default function ArtistDashboard() {
  const { t, isArabic } = useLanguage();

  const [tab, setTab] = useState('overview');
  const [artistId, setArtistId] = useState(null);
  const [artworks, setArtworks] = useState([]);
  const [workshops, setWorkshops] = useState([]);
  const [sales, setSales] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [statsError, setStatsError] = useState('');

  const [editing, setEditing] = useState(null);
  const [title, setTitle] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState('Landscape');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [capacity, setCapacity] = useState(10);
  const [duration, setDuration] = useState('');
  const [level, setLevel] = useState('Beginner');
  const [status, setStatus] = useState('draft');
  const [image, setImage] = useState(null);
  const [existingImage, setExistingImage] = useState('');
  const [fileKey, setFileKey] = useState(0);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const categories = {
    Landscape: t('Landscape', 'مناظر طبيعية'),
    Abstract: t('Abstract', 'فن تجريدي'),
    Classic: t('Classic', 'فن كلاسيكي'),
    Portrait: t('Portrait', 'رسم شخصي'),
    'Digital Art': t('Digital Art', 'فن رقمي'),
  };

  const levels = {
    Beginner: t('Beginner', 'مبتدئ'),
    Intermediate: t('Intermediate', 'متوسط'),
    Advanced: t('Advanced', 'متقدم'),
    'All levels': t('All levels', 'جميع المستويات'),
  };

  const statuses = {
    draft: t('Draft', 'مسودة'),
    published: t('Published', 'منشور'),
    hidden: t('Hidden', 'مخفي'),
    sold: t('Sold', 'تم البيع'),
    confirmed: t('Confirmed', 'مؤكد'),
    cancelled: t('Cancelled', 'ملغى'),
    pending: t('Pending', 'قيد الانتظار'),
  };

  function formatPrice(price) {
    return isArabic
      ? `${Number(price).toFixed(2)} ر.س`
      : `SAR ${Number(price).toFixed(2)}`;
  }

  function formatDate(value, withTime = false) {
    if (!value) return '—';

    return new Date(value).toLocaleString(
      isArabic ? 'ar-SA-u-ca-gregory' : 'en-GB',
      {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
      }
    );
  }

  useEffect(() => {
    initialize();
  }, []);

  async function initialize() {
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.getUser();

      if (error) throw error;

      if (!data.user) {
        throw new Error(t('Please sign in.', 'يرجى تسجيل الدخول.'));
      }

      setArtistId(data.user.id);
      await loadData(data.user.id);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadData(id) {
    const [artResult, workshopResult] = await Promise.all([
      supabase
        .from('artworks')
        .select('*')
        .eq('artist_id', id)
        .order('created_at', { ascending: false }),

      supabase
        .from('workshops')
        .select('*')
        .eq('artist_id', id)
        .order('created_at', { ascending: false }),
    ]);

    if (artResult.error) throw artResult.error;
    if (workshopResult.error) throw workshopResult.error;

    const myArtworks = artResult.data || [];
    const myWorkshops = workshopResult.data || [];

    setArtworks(myArtworks);
    setWorkshops(myWorkshops);

    await loadStatistics(myArtworks, myWorkshops);
  }

  async function loadStatistics(myArtworks, myWorkshops) {
    setStatsError('');

    try {
      const artworkIds = myArtworks.map((item) => item.id);
      const workshopIds = myWorkshops.map((item) => item.id);

      const [salesResult, bookingsResult] = await Promise.all([
        artworkIds.length
          ? supabase
              .from('order_items')
              .select('id, order_id, artwork_id, price')
              .in('artwork_id', artworkIds)
          : Promise.resolve({ data: [], error: null }),

        workshopIds.length
          ? supabase
              .from('bookings')
              .select('*')
              .in('workshop_id', workshopIds)
              .order('created_at', { ascending: false })
          : Promise.resolve({ data: [], error: null }),
      ]);

      if (salesResult.error) throw salesResult.error;
      if (bookingsResult.error) throw bookingsResult.error;

      setSales(
        (salesResult.data || []).map((item) => ({
          ...item,
          artwork:
            myArtworks.find((art) => art.id === item.artwork_id)?.title || '',
        }))
      );

      setBookings(
        (bookingsResult.data || []).map((item) => ({
          ...item,
          workshop:
            myWorkshops.find((workshop) => workshop.id === item.workshop_id)
              ?.title || '',
        }))
      );
    } catch (error) {
      setSales([]);
      setBookings([]);
      setStatsError(error.message);
    }
  }

  const totalSales = sales.reduce((sum, item) => sum + Number(item.price), 0);

  const confirmedBookings = bookings.filter(
    (item) => item.status === 'confirmed'
  );

  function resetForm() {
    setTitle('');
    setPrice('');
    setCategory('Landscape');
    setDescription('');
    setDate('');
    setCapacity(10);
    setDuration('');
    setLevel('Beginner');
    setStatus('draft');
    setImage(null);
    setExistingImage('');
    setEditing(null);
    setFileKey((prev) => prev + 1);
  }

  function changeTab(value) {
    if (saving) return;

    setTab(value);
    setMessage('');
    resetForm();
  }

  async function uploadImage(file) {
    if (!file) return null;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowed.includes(file.type)) {
      throw new Error(
        t(
          'Please select a JPG, PNG or WEBP image.',
          'يرجى اختيار صورة بصيغة JPG أو PNG أو WEBP.'
        )
      );
    }

    if (file.size > 5 * 1024 * 1024) {
      throw new Error(
        t(
          'Image must be smaller than 5 MB.',
          'يجب ألا يتجاوز حجم الصورة 5 ميجابايت.'
        )
      );
    }

    const extension =
      file.type === 'image/png'
        ? 'png'
        : file.type === 'image/webp'
        ? 'webp'
        : 'jpg';

    const path = `${artistId}/${tab}-${crypto.randomUUID()}.${extension}`;

    const { error } = await supabase.storage
      .from('artworks')
      .upload(path, file, {
        contentType: file.type,
        upsert: false,
      });

    if (error) throw error;

    const { data } = supabase.storage.from('artworks').getPublicUrl(path);

    return {
      url: data.publicUrl,
      path,
    };
  }

  async function removeImage(url) {
    if (!url) return;

    const marker = '/storage/v1/object/public/artworks/';
    const index = url.indexOf(marker);

    if (index === -1) return;

    const path = decodeURIComponent(url.slice(index + marker.length));

    if (!path.startsWith(`${artistId}/`)) return;

    const { error } = await supabase.storage.from('artworks').remove([path]);

    if (error) throw error;
  }

  async function saveItem(e) {
    e.preventDefault();

    if (saving || !artistId) return;

    setSaving(true);
    setMessage('');

    let uploaded = null;
    let committed = false;

    try {
      if (!title.trim()) {
        throw new Error(t('Please enter a title.', 'يرجى إدخال العنوان.'));
      }

      if (status === 'published' && !image && !existingImage) {
        throw new Error(
          t(
            'Please upload an image before publishing.',
            'يرجى رفع صورة قبل النشر.'
          )
        );
      }

      if (image) {
        uploaded = await uploadImage(image);
      }

      const item = {
        artist_id: artistId,
        title: title.trim(),
        description: description.trim(),
        price: Number(price),
        image_url: uploaded?.url || existingImage || null,
        status,
      };

      if (tab === 'artworks') {
        item.category = category;
      } else {
        item.workshop_date = new Date(date).toISOString();
        item.capacity = Number(capacity);
        item.duration = duration.trim();
        item.level = level;
      }

      let result;

      if (editing) {
        let query = supabase
          .from(tab)
          .update(item)
          .eq('id', editing)
          .eq('artist_id', artistId);

        if (tab === 'artworks') {
          query = query.neq('status', 'sold');
        }

        result = await query.select('id').single();
      } else {
        result = await supabase.from(tab).insert(item).select('id').single();
      }

      if (result.error) throw result.error;

      committed = true;

      let warning = '';

      if (uploaded && existingImage) {
        try {
          await removeImage(existingImage);
        } catch {
          warning = t(
            ' Previous image could not be removed.',
            ' تعذر حذف الصورة السابقة.'
          );
        }
      }

      const success = editing
        ? t('Item updated successfully.', 'تم تحديث البيانات بنجاح.')
        : t('Item added successfully.', 'تمت الإضافة بنجاح.');

      resetForm();
      await loadData(artistId);

      setMessage(success + warning);
    } catch (error) {
      if (uploaded && !committed) {
        await supabase.storage.from('artworks').remove([uploaded.path]);
      }

      setMessage(
        committed
          ? t(
              'Item saved, but the list could not be refreshed.',
              'تم الحفظ، ولكن تعذر تحديث القائمة.'
            )
          : error.message
      );
    } finally {
      setSaving(false);
    }
  }

  function localDate(value) {
    if (!value) return '';

    const d = new Date(value);

    if (Number.isNaN(d.getTime())) return '';

    return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }

  function editItem(item) {
    setEditing(item.id);
    setTitle(item.title);
    setPrice(item.price);
    setCategory(item.category || 'Landscape');
    setDescription(item.description || '');
    setDate(localDate(item.workshop_date));
    setCapacity(item.capacity || 10);
    setDuration(item.duration || '');
    setLevel(item.level || 'Beginner');
    setStatus(item.status || 'draft');
    setExistingImage(item.image_url || '');
    setImage(null);
    setFileKey((prev) => prev + 1);
    setMessage('');

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function deleteItem(item) {
    if (saving || !artistId) return;

    if (!window.confirm(t('Delete this item?', 'هل تريد حذف هذا العنصر؟'))) {
      return;
    }

    setSaving(true);
    setMessage('');

    try {
      let query = supabase
        .from(tab)
        .delete()
        .eq('id', item.id)
        .eq('artist_id', artistId);

      if (tab === 'artworks') {
        query = query.neq('status', 'sold');
      }

      const { error } = await query.select('id').single();

      if (error) throw error;

      let warning = '';

      if (item.image_url) {
        try {
          await removeImage(item.image_url);
        } catch {
          warning = t(
            ' Image could not be removed.',
            ' تعذر حذف الصورة من مساحة التخزين.'
          );
        }
      }

      if (editing === item.id) resetForm();

      await loadData(artistId);

      setMessage(t('Item deleted.', 'تم الحذف بنجاح.') + warning);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  const menu = [
    ['overview', t('Overview', 'نظرة عامة')],
    ['artworks', t('My artworks', 'أعمالي الفنية')],
    ['workshops', t('My workshops', 'ورش العمل الخاصة بي')],
    ['sales', t('Sales', 'المبيعات')],
    ['bookings', t('Bookings', 'الحجوزات')],
  ];

  const isArtwork = tab === 'artworks';

  return (
    <main className="dashboard-page">
      <section className="dashboard-header">
        <div>
          <span>{t('YOUR CREATIVE SPACE', 'مساحتك الإبداعية')}</span>

          <h1>{t('Artist Dashboard', 'لوحة تحكم الفنان')}</h1>

          <p>
            {t(
              'Manage your artwork, workshops, and creative business.',
              'أدر أعمالك الفنية وورش العمل ونشاطك الإبداعي.'
            )}
          </p>
        </div>

        <a className="primary-btn" href="#profile">
          {t('My profile', 'ملفي الشخصي')}
        </a>
      </section>

      <div className="dashboard-layout">
        <aside className="dashboard-sidebar">
          {menu.map(([value, label]) => (
            <button
              key={value}
              disabled={saving}
              className={tab === value ? 'dashboard-active' : ''}
              onClick={() => changeTab(value)}
            >
              {label}
            </button>
          ))}

          <a href="#home">{t('Back to website', 'العودة للموقع')}</a>
        </aside>

        <section className="dashboard-content">
          {loading && (
            <p>{t('Loading your dashboard...', 'جارٍ تحميل لوحة التحكم...')}</p>
          )}

          {message && (
            <p className="dashboard-message" role="status">
              {message}
            </p>
          )}

          {statsError && (
            <p className="dashboard-message" role="alert">
              {t('Unable to load statistics:', 'تعذر تحميل الإحصائيات:')}{' '}
              {statsError}
            </p>
          )}

          {!loading && tab === 'overview' && (
            <>
              <h2>{t('Overview', 'نظرة عامة')}</h2>

              <div className="dashboard-stats">
                {[
                  [t('My artworks', 'أعمالي الفنية'), artworks.length],
                  [t('My workshops', 'ورش العمل'), workshops.length],
                  [
                    t('Published artworks', 'اللوحات المنشورة'),
                    artworks.filter((item) => item.status === 'published')
                      .length,
                  ],
                  [
                    t('Sold artworks', 'اللوحات المباعة'),
                    artworks.filter((item) => item.status === 'sold').length,
                  ],
                  [
                    t('Demo sales', 'المبيعات التجريبية'),
                    statsError
                      ? t('Unavailable', 'غير متاح')
                      : formatPrice(totalSales),
                  ],
                  [
                    t('Confirmed bookings', 'الحجوزات المؤكدة'),
                    statsError
                      ? t('Unavailable', 'غير متاح')
                      : confirmedBookings.length,
                  ],
                ].map(([label, value]) => (
                  <article className="dashboard-stat" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </article>
                ))}
              </div>

              <div className="dashboard-welcome">
                <h2>{t('Make something beautiful.', 'اصنع شيئًا جميلًا.')}</h2>

                <p>
                  {t(
                    'Share your creativity with the Artora community.',
                    'شارك إبداعك مع مجتمع أرتورا.'
                  )}
                </p>

                <div className="dashboard-actions">
                  <button
                    className="primary-btn"
                    onClick={() => changeTab('artworks')}
                  >
                    {t('Add artwork', 'إضافة لوحة')}
                  </button>

                  <button
                    className="primary-btn"
                    onClick={() => changeTab('workshops')}
                  >
                    {t('Add workshop', 'إضافة ورشة')}
                  </button>
                </div>
              </div>
            </>
          )}

          {!loading && (tab === 'artworks' || tab === 'workshops') && (
            <>
              <h2>
                {isArtwork
                  ? t('My artworks', 'أعمالي الفنية')
                  : t('My workshops', 'ورش العمل الخاصة بي')}
              </h2>

              <form className="dashboard-form" onSubmit={saveItem}>
                <h3>
                  {isArtwork
                    ? editing
                      ? t('Edit artwork', 'تعديل اللوحة')
                      : t('Add new artwork', 'إضافة لوحة جديدة')
                    : editing
                    ? t('Edit workshop', 'تعديل الورشة')
                    : t('Add new workshop', 'إضافة ورشة جديدة')}
                </h3>

                <fieldset
                  disabled={saving}
                  style={{
                    border: 0,
                    padding: 0,
                    margin: 0,
                    display: 'grid',
                    gap: '16px',
                    minWidth: 0,
                  }}
                >
                  <label>
                    {t('Title', 'العنوان')}

                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder={t('Enter title', 'أدخل العنوان')}
                      required
                    />
                  </label>

                  <label>
                    {t('Description', 'الوصف')}

                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t(
                        'Describe your work...',
                        'اكتب وصفًا لعملك...'
                      )}
                      rows={4}
                      style={{
                        padding: '12px',
                        borderRadius: '10px',
                        border: '1px solid #D8CCE8',
                        width: '100%',
                        font: 'inherit',
                      }}
                    />
                  </label>

                  <label>
                    {t('Price (SAR)', 'السعر (ريال سعودي)')}

                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      required
                    />
                  </label>

                  {isArtwork ? (
                    <label>
                      {t('Category', 'التصنيف')}

                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                      >
                        {Object.entries(categories).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : (
                    <>
                      <label>
                        {t('Workshop date and time', 'تاريخ ووقت الورشة')}

                        <input
                          type="datetime-local"
                          value={date}
                          onChange={(e) => setDate(e.target.value)}
                          required
                        />
                      </label>

                      <label>
                        {t('Maximum participants', 'الحد الأقصى للمشاركين')}

                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={capacity}
                          onChange={(e) => setCapacity(e.target.value)}
                          required
                        />
                      </label>

                      <label>
                        {t('Workshop duration', 'مدة الورشة')}

                        <input
                          value={duration}
                          onChange={(e) => setDuration(e.target.value)}
                          placeholder={t('Example: 2 hours', 'مثال: ساعتان')}
                        />
                      </label>

                      <label>
                        {t('Workshop level', 'مستوى الورشة')}

                        <select
                          value={level}
                          onChange={(e) => setLevel(e.target.value)}
                        >
                          {Object.entries(levels).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}

                  <label>
                    {isArtwork
                      ? t('Artwork image', 'صورة اللوحة')
                      : t('Workshop image', 'صورة الورشة')}

                    <input
                      key={fileKey}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => setImage(e.target.files?.[0] || null)}
                    />

                    <small>
                      {t(
                        'JPG, PNG or WEBP — Maximum 5 MB',
                        'JPG أو PNG أو WEBP — الحد الأقصى 5 ميجابايت'
                      )}
                    </small>
                  </label>

                  {existingImage && (
                    <img
                      src={existingImage}
                      alt={t('Current image', 'الصورة الحالية')}
                      style={{
                        width: '180px',
                        height: '130px',
                        objectFit: 'cover',
                        borderRadius: '12px',
                      }}
                    />
                  )}

                  {image && (
                    <p>
                      {t('Selected image', 'الصورة المختارة')}: {image.name}
                    </p>
                  )}

                  <label>
                    {t('Status', 'الحالة')}

                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      {['draft', 'published', 'hidden'].map((value) => (
                        <option key={value} value={value}>
                          {statuses[value]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="dashboard-actions">
                    <button
                      className="primary-btn"
                      type="submit"
                      disabled={!artistId || saving}
                    >
                      {saving
                        ? t('Saving...', 'جارٍ الحفظ...')
                        : editing
                        ? t('Save changes', 'حفظ التعديلات')
                        : t('Add item', 'إضافة')}
                    </button>

                    {editing && (
                      <button
                        type="button"
                        className="dashboard-edit"
                        onClick={resetForm}
                      >
                        {t('Cancel', 'إلغاء')}
                      </button>
                    )}
                  </div>
                </fieldset>
              </form>

              <div className="dashboard-table-wrap">
                <table className="dashboard-table">
                  <thead>
                    <tr>
                      <th>{t('Image', 'الصورة')}</th>
                      <th>{t('Title', 'العنوان')}</th>

                      <th>
                        {isArtwork
                          ? t('Category', 'التصنيف')
                          : t('Date', 'التاريخ')}
                      </th>

                      <th>{t('Price', 'السعر')}</th>
                      <th>{t('Status', 'الحالة')}</th>
                      <th>{t('Actions', 'الإجراءات')}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {(isArtwork ? artworks : workshops).map((item) => (
                      <tr key={item.id}>
                        <td>
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.title}
                              style={{
                                width: '65px',
                                height: '55px',
                                objectFit: 'cover',
                                borderRadius: '8px',
                              }}
                            />
                          ) : (
                            t('No image', 'لا توجد صورة')
                          )}
                        </td>

                        <td>{item.title}</td>

                        <td>
                          {isArtwork
                            ? categories[item.category] || item.category
                            : formatDate(item.workshop_date, true)}
                        </td>

                        <td>{formatPrice(item.price)}</td>

                        <td>{statuses[item.status] || item.status}</td>

                        <td>
                          {item.status === 'sold' ? (
                            <span>{statuses.sold}</span>
                          ) : (
                            <div className="dashboard-actions">
                              <button
                                className="dashboard-edit"
                                disabled={saving}
                                onClick={() => editItem(item)}
                              >
                                {t('Edit', 'تعديل')}
                              </button>

                              <button
                                className="dashboard-delete"
                                disabled={saving}
                                onClick={() => deleteItem(item)}
                              >
                                {t('Delete', 'حذف')}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {(isArtwork ? artworks : workshops).length === 0 && (
                  <p>
                    {t('No items added yet.', 'لم تتم إضافة أي عناصر بعد.')}
                  </p>
                )}
              </div>
            </>
          )}

          {!loading && tab === 'sales' && (
            <>
              <h2>{t('Sales history', 'سجل المبيعات')}</h2>

              {!statsError && (
                <>
                  <div className="dashboard-stats">
                    <article className="dashboard-stat">
                      <span>{t('Demo sales', 'المبيعات التجريبية')}</span>

                      <strong>{formatPrice(totalSales)}</strong>
                    </article>

                    <article className="dashboard-stat">
                      <span>{t('Recorded sales', 'عدد المبيعات')}</span>

                      <strong>{sales.length}</strong>
                    </article>
                  </div>

                  <p>
                    {t(
                      'Demo transactions — no real payments collected.',
                      'معاملات تجريبية دون مدفوعات حقيقية.'
                    )}
                  </p>

                  {sales.length === 0 ? (
                    <div className="dashboard-empty">
                      <p>
                        {t(
                          'No sales recorded yet.',
                          'لا توجد مبيعات مسجلة بعد.'
                        )}
                      </p>
                    </div>
                  ) : (
                    <div className="dashboard-table-wrap">
                      <table className="dashboard-table">
                        <thead>
                          <tr>
                            <th>{t('Order', 'الطلب')}</th>
                            <th>{t('Artwork', 'اللوحة')}</th>
                            <th>{t('Sale price', 'سعر البيع')}</th>
                          </tr>
                        </thead>

                        <tbody>
                          {sales.map((item) => (
                            <tr key={item.id}>
                              <td>
                                <bdi>#{item.order_id.slice(0, 8)}</bdi>
                              </td>

                              <td>
                                {item.artwork || t('Artwork', 'لوحة فنية')}
                              </td>

                              <td>{formatPrice(item.price)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {!loading && tab === 'bookings' && (
            <>
              <h2>{t('Workshop bookings', 'حجوزات ورش العمل')}</h2>

              {!statsError && (
                <>
                  <div className="dashboard-stats">
                    <article className="dashboard-stat">
                      <span>{t('Confirmed bookings', 'الحجوزات المؤكدة')}</span>

                      <strong>{confirmedBookings.length}</strong>
                    </article>

                    <article className="dashboard-stat">
                      <span>{t('Cancelled bookings', 'الحجوزات الملغاة')}</span>

                      <strong>
                        {
                          bookings.filter((item) => item.status === 'cancelled')
                            .length
                        }
                      </strong>
                    </article>
                  </div>

                  {bookings.length === 0 ? (
                    <div className="dashboard-empty">
                      <p>
                        {t(
                          'No customer bookings recorded yet.',
                          'لا توجد حجوزات مسجلة بعد.'
                        )}
                      </p>
                    </div>
                  ) : (
                    <div className="dashboard-table-wrap">
                      <table className="dashboard-table">
                        <thead>
                          <tr>
                            <th>{t('Booking', 'الحجز')}</th>
                            <th>{t('Workshop', 'الورشة')}</th>
                            <th>{t('Reservation date', 'تاريخ الحجز')}</th>
                            <th>{t('Status', 'الحالة')}</th>
                          </tr>
                        </thead>

                        <tbody>
                          {bookings.map((item) => (
                            <tr key={item.id}>
                              <td>
                                <bdi>#{item.id.slice(0, 8)}</bdi>
                              </td>

                              <td>
                                {item.workshop || t('Workshop', 'ورشة عمل')}
                              </td>

                              <td>{formatDate(item.created_at)}</td>

                              <td
                                style={{
                                  color:
                                    item.status === 'confirmed'
                                      ? '#42734b'
                                      : item.status === 'cancelled'
                                      ? '#a34c60'
                                      : '#9a7841',
                                }}
                              >
                                {statuses[item.status] || item.status}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
