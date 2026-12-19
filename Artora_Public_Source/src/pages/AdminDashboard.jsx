import { useState, useEffect } from 'react';
import { supabase } from '../supabase';
import { useLanguage } from '../LanguageContext';
import './Dashboard.css';

const initialData = {
  users: [],
  artworks: [],
  workshops: [],
  orders: [],
  bookings: [],
};

export default function AdminDashboard() {
  const { t, isArabic } = useLanguage();

  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(initialData);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const roles = {
    admin: t('Administrator', 'مسؤول الإدارة'),
    artist: t('Artist', 'فنان'),
    customer: t('Art Lover', 'محب للفن'),
  };

  const statuses = {
    Registered: t('Registered', 'مسجل'),
    draft: t('Draft', 'مسودة'),
    published: t('Published', 'منشور'),
    hidden: t('Hidden', 'مخفي'),
    sold: t('Sold', 'تم البيع'),
    completed: t('Completed', 'مكتمل'),
    confirmed: t('Confirmed', 'مؤكد'),
    pending: t('Pending', 'قيد الانتظار'),
    cancelled: t('Cancelled', 'ملغى'),
  };

  useEffect(() => {
    loadData();
  }, []);

  function formatPrice(price) {
    return isArabic
      ? `${Number(price).toFixed(2)} ر.س`
      : `SAR ${Number(price).toFixed(2)}`;
  }

  function formatDate(value) {
    if (!value) return '—';

    return new Date(value).toLocaleDateString(
      isArabic ? 'ar-SA-u-ca-gregory' : 'en-GB',
      {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }
    );
  }

  async function loadData() {
    setLoading(true);
    setError('');

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;

      if (!authData.user) {
        throw new Error(t('Please sign in first.', 'يرجى تسجيل الدخول أولًا.'));
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', authData.user.id)
        .single();

      if (profileError) throw profileError;

      if (profile.role !== 'admin') {
        throw new Error(
          t('Administrator access required.', 'يجب امتلاك صلاحية الإدارة.')
        );
      }

      const results = await Promise.all([
        supabase
          .from('profiles')
          .select('id, name, role, created_at')
          .order('created_at', { ascending: false }),

        supabase
          .from('artworks')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('workshops')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('orders')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('bookings')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

      for (const result of results) {
        if (result.error) throw result.error;
      }

      const users = results[0].data || [];
      const artworks = results[1].data || [];
      const workshops = results[2].data || [];
      const orders = results[3].data || [];
      const bookings = results[4].data || [];

      function findUser(id) {
        return users.find((user) => user.id === id)?.name || '';
      }

      setData({
        users: users.map((user) => ({
          ...user,
          name: user.name || '',
          detail: user.role,
          status: 'Registered',
        })),

        artworks: artworks.map((art) => ({
          ...art,
          name: art.title,
          detail: findUser(art.artist_id),
        })),

        workshops: workshops.map((workshop) => ({
          ...workshop,
          name: workshop.title,
          detail: findUser(workshop.artist_id),
        })),

        orders: orders.map((order) => ({
          ...order,
          name: `#${order.id.slice(0, 8)}`,
          detail: findUser(order.user_id),
        })),

        bookings: bookings.map((booking) => ({
          ...booking,
          name:
            workshops.find((workshop) => workshop.id === booking.workshop_id)
              ?.title || '',
          detail: findUser(booking.user_id),
        })),
      });
    } catch (error) {
      setError(
        error.message ||
          t('Unable to load dashboard.', 'تعذر تحميل لوحة الإدارة.')
      );
    } finally {
      setLoading(false);
    }
  }

  function changeTab(value) {
    setTab(value);
    setSearch('');
    setMessage('');
  }

  async function toggleStatus(item) {
    if (saving) return;

    if (!['artworks', 'workshops'].includes(tab)) {
      return;
    }

    if (!['published', 'hidden'].includes(item.status)) {
      return;
    }

    const newStatus = item.status === 'published' ? 'hidden' : 'published';

    const confirmed = window.confirm(
      newStatus === 'hidden'
        ? t(
            'Hide this item from the website?',
            'هل تريد إخفاء هذا العنصر من الموقع؟'
          )
        : t('Publish this item again?', 'هل تريد إعادة نشر هذا العنصر؟')
    );

    if (!confirmed) return;

    setSaving(true);
    setMessage('');

    try {
      if (tab === 'artworks' && newStatus === 'published' && !item.image_url) {
        throw new Error(
          t(
            'This artwork requires an image.',
            'تحتاج هذه اللوحة إلى صورة قبل النشر.'
          )
        );
      }

      const { error } = await supabase
        .from(tab)
        .update({ status: newStatus })
        .eq('id', item.id)
        .eq('status', item.status)
        .select('id')
        .single();

      if (error) throw error;

      await loadData();

      setMessage(
        newStatus === 'hidden'
          ? t('Item hidden successfully.', 'تم إخفاء العنصر بنجاح.')
          : t('Item published successfully.', 'تم نشر العنصر بنجاح.')
      );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setSaving(false);
    }
  }

  const totalSales = data.orders
    .filter((order) => order.status === 'completed')
    .reduce((sum, order) => sum + Number(order.total), 0);

  function displayName(item) {
    if (tab === 'orders') {
      return `${t('Order', 'طلب')} ${item.name}`;
    }

    if (item.name) return item.name;

    return tab === 'users'
      ? t('Artora member', 'عضو أرتورا')
      : t('Art workshop', 'ورشة فنية');
  }

  function displayDetail(item) {
    if (tab === 'users') {
      return roles[item.detail] || item.detail;
    }

    return item.detail || t('Unknown user', 'مستخدم غير معروف');
  }

  const records = (data[tab] || []).filter((item) =>
    `${item.name} ${displayName(item)} ${item.detail} ${displayDetail(item)} ${
      item.status
    } ${statuses[item.status] || ''}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const titles = {
    users: t('Users & artists', 'المستخدمون والفنانون'),
    artworks: t('Manage artworks', 'إدارة الأعمال الفنية'),
    workshops: t('Manage workshops', 'إدارة ورش العمل'),
    orders: t('Customer orders', 'طلبات العملاء'),
    bookings: t('Workshop bookings', 'حجوزات ورش العمل'),
  };

  const activeStatuses = [
    'registered',
    'published',
    'completed',
    'confirmed',
    'sold',
  ];

  const menu = [
    ['overview', t('Overview', 'نظرة عامة')],
    ['users', t('Users & artists', 'المستخدمون والفنانون')],
    ['artworks', t('Artworks', 'الأعمال الفنية')],
    ['workshops', t('Workshops', 'ورش العمل')],
    ['orders', t('Orders', 'الطلبات')],
    ['bookings', t('Bookings', 'الحجوزات')],
  ];

  return (
    <main className="dashboard-page">
      <section className="dashboard-header admin-header">
        <div>
          <span>{t('ARTORA MANAGEMENT', 'إدارة أرتورا')}</span>

          <h1>{t('Admin Dashboard', 'لوحة تحكم الإدارة')}</h1>

          <p>
            {t(
              'Manage and monitor the Artora platform.',
              'أدر منصة أرتورا وتابع النشاط والإحصائيات.'
            )}
          </p>
        </div>

        <a className="primary-btn" href="#home">
          {t('View website', 'عرض الموقع')}
        </a>
      </section>

      <p className="dashboard-demo">
        {t(
          'Connected to Supabase. All purchases and payments are simulated.',
          'متصل بقاعدة البيانات. جميع عمليات الشراء والدفع تجريبية.'
        )}
      </p>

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

          <a href="#profile">{t('My profile', 'ملفي الشخصي')}</a>

          <a href="#home">{t('Back to website', 'العودة للموقع')}</a>
        </aside>

        <section className="dashboard-content">
          <button
            className="dashboard-edit"
            onClick={loadData}
            disabled={loading || saving}
            style={{ marginBottom: '20px' }}
          >
            {t('Refresh data', 'تحديث البيانات')}
          </button>

          {loading && (
            <p>{t('Loading dashboard...', 'جارٍ تحميل لوحة الإدارة...')}</p>
          )}

          {error && (
            <p className="dashboard-message" role="alert">
              {error}
            </p>
          )}

          {message && (
            <p className="dashboard-message" role="status">
              {message}
            </p>
          )}

          {!loading && !error && tab === 'overview' && (
            <>
              <h2>{t('Platform overview', 'نظرة عامة على المنصة')}</h2>

              <div className="dashboard-stats">
                {[
                  [t('Total users', 'إجمالي المستخدمين'), data.users.length],

                  [
                    t('Artists', 'الفنانون'),
                    data.users.filter((user) => user.role === 'artist').length,
                  ],

                  [
                    t('Customers', 'العملاء'),
                    data.users.filter((user) => user.role === 'customer')
                      .length,
                  ],

                  [t('Artworks', 'الأعمال الفنية'), data.artworks.length],

                  [
                    t('Published artworks', 'اللوحات المنشورة'),
                    data.artworks.filter((art) => art.status === 'published')
                      .length,
                  ],

                  [
                    t('Sold artworks', 'اللوحات المباعة'),
                    data.artworks.filter((art) => art.status === 'sold').length,
                  ],

                  [t('Workshops', 'ورش العمل'), data.workshops.length],

                  [t('Orders', 'الطلبات'), data.orders.length],

                  [
                    t('Confirmed bookings', 'الحجوزات المؤكدة'),
                    data.bookings.filter(
                      (booking) => booking.status === 'confirmed'
                    ).length,
                  ],

                  [
                    t('Total demo sales', 'إجمالي المبيعات التجريبية'),
                    formatPrice(totalSales),
                  ],
                ].map(([label, value]) => (
                  <article className="dashboard-stat" key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </article>
                ))}
              </div>

              <div className="dashboard-welcome">
                <h2>{t('Platform management', 'إدارة المنصة')}</h2>

                <p>
                  {t(
                    'Review content and monitor the Artora community.',
                    'راجع المحتوى وتابع نشاط مجتمع أرتورا.'
                  )}
                </p>

                <button
                  className="primary-btn"
                  onClick={() => changeTab('artworks')}
                >
                  {t('Manage artworks', 'إدارة الأعمال الفنية')}
                </button>
              </div>
            </>
          )}

          {!loading && !error && tab !== 'overview' && (
            <>
              <h2>{titles[tab]}</h2>

              <input
                className="dashboard-search"
                type="search"
                placeholder={t('Search records...', 'ابحث في السجلات...')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />

              {tab === 'users' && (
                <p>
                  {t(
                    'View registered members and their account roles.',
                    'عرض الأعضاء المسجلين وأنواع حساباتهم.'
                  )}
                </p>
              )}

              {tab === 'orders' && (
                <p>
                  {t(
                    'Demo orders — no real payments collected.',
                    'طلبات تجريبية دون مدفوعات حقيقية.'
                  )}
                </p>
              )}

              <p>
                {t(
                  `${records.length} records found`,
                  `عدد السجلات: ${records.length}`
                )}
              </p>

              {records.length === 0 ? (
                <div className="dashboard-empty">
                  <p>{t('No records found.', 'لا توجد سجلات.')}</p>
                </div>
              ) : (
                <div className="dashboard-table-wrap">
                  <table className="dashboard-table">
                    <thead>
                      <tr>
                        {tab === 'artworks' && <th>{t('Image', 'الصورة')}</th>}

                        <th>{t('Name', 'الاسم')}</th>

                        <th>
                          {tab === 'users'
                            ? t('Role', 'نوع الحساب')
                            : tab === 'artworks' || tab === 'workshops'
                            ? t('Artist', 'الفنان')
                            : t('Customer', 'العميل')}
                        </th>

                        {['artworks', 'workshops', 'orders'].includes(tab) && (
                          <th>
                            {tab === 'orders'
                              ? t('Total', 'الإجمالي')
                              : t('Price', 'السعر')}
                          </th>
                        )}

                        <th>{t('Date', 'التاريخ')}</th>
                        <th>{t('Status', 'الحالة')}</th>

                        {['artworks', 'workshops'].includes(tab) && (
                          <th>{t('Actions', 'الإجراءات')}</th>
                        )}
                      </tr>
                    </thead>

                    <tbody>
                      {records.map((item) => (
                        <tr key={item.id}>
                          {tab === 'artworks' && (
                            <td>
                              {item.image_url ? (
                                <img
                                  src={item.image_url}
                                  alt={item.name}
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
                          )}

                          <td>{displayName(item)}</td>

                          <td>{displayDetail(item)}</td>

                          {['artworks', 'workshops', 'orders'].includes(
                            tab
                          ) && (
                            <td>
                              {formatPrice(
                                tab === 'orders' ? item.total : item.price
                              )}
                            </td>
                          )}

                          <td>
                            {formatDate(
                              tab === 'workshops'
                                ? item.workshop_date
                                : item.created_at
                            )}
                          </td>

                          <td>
                            <span
                              className={
                                activeStatuses.includes(
                                  item.status.toLowerCase()
                                )
                                  ? 'dashboard-status'
                                  : 'dashboard-status status-inactive'
                              }
                            >
                              {statuses[item.status] || item.status}
                            </span>
                          </td>

                          {['artworks', 'workshops'].includes(tab) && (
                            <td>
                              {['published', 'hidden'].includes(item.status) ? (
                                <button
                                  className={
                                    item.status === 'published'
                                      ? 'dashboard-delete'
                                      : 'dashboard-edit'
                                  }
                                  disabled={saving}
                                  onClick={() => toggleStatus(item)}
                                >
                                  {item.status === 'published'
                                    ? t('Hide', 'إخفاء')
                                    : t('Publish', 'نشر')}
                                </button>
                              ) : (
                                '—'
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
