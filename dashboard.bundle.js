(function () {
  const { useState, useEffect, createElement, Fragment, StrictMode } = window.React;
  const ReactDOM = window.ReactDOM;
  const h = createElement;

  const UKRAINIAN_REGIONS = [
    'Київ', 'Сімферополь', 'Вінницька', 'Волинська', 'Дніпропетровська', 
    'Донецька', 'Житомирська', 'Закарпатська', 'Запорізька', 'Івано-Франківська', 
    'Київська', 'Кіровоградська', 'Луганська', 'Львівська', 'Миколаївська', 
    'Одеська', 'Полтавська', 'Рівненська', 'Сумська', 'Тернопільська', 
    'Харківська', 'Херсонська', 'Хмельницька', 'Черкаська', 'Чернівецька', 'Чернігівська'
  ];

  function getUserRank(createdAt, postCount) {
    const monthsActive = (new Date() - new Date(createdAt)) / (1000 * 60 * 60 * 24 * 30.44);
    
    if (postCount >= 50 && monthsActive >= 6) return { rank: "Майстер Форуму", color: "#8e44ad" };
    if (postCount >= 20) return { rank: "Ветеран Спільноти", color: "#387c10" };
    if (postCount >= 5) return { rank: "Активний Учасник", color: "#3678bd" };
    if (monthsActive > 1) return { rank: "Досвідчений Користувач", color: "#f39c12" };
    return { rank: "Новачок", color: "#7f8c8d" };
  }
  
  function formatTime(timestamp) {
      return new Date(timestamp).toLocaleString('uk-UA', { 
          day: '2-digit', 
          month: '2-digit', 
          year: 'numeric',
          hour: '2-digit', 
          minute: '2-digit' 
      });
  }

  function StatCard({ title, value, type = 'default', index }) {
      const className = `stat-card stat-card-${type} appear-from-top`;
      const style = { animationDelay: `${0.1 * index}s` };
      
      let numberClassName = 'stat-number';
      if (type === 'small' || type === 'tag') numberClassName = 'stat-number-small';

      return h('div', { className, style }, 
          h('h3', null, title),
          type === 'tag' 
            ? h('div', { className: 'tag-cloud-inner' }, value)
            : h('p', null, h('span', { className: numberClassName }, value))
      );
  }

  function UserPostItem({ post }) {
    return h('div', { className: 'user-post-item' },
      h('p', { className: 'post-title-link' }, 
        h('strong', null, post.title),
        h('span', { className: 'post-anonymous-badge' }, post.anonymous ? " (Анонімно)" : "")
      ),
      h('p', { className: 'post-content-preview' }, 
        post.content.substring(0, 100) + (post.content.length > 100 ? '...' : '')
      ),
      h('div', { className: 'post-meta-line' },
        h('span', null, "Створено: ", formatTime(post.created_at)),
        h('a', { className: 'view-on-forum', href: `messages.html#post-${post.id}` }, "Переглянути")
      )
    );
  }

  function UserStatsDashboard() {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    
    const [mockGender] = useState(Math.random() > 0.5 ? 'Чоловіча' : 'Жіноча');
    const [mockRegion] = useState(UKRAINIAN_REGIONS[Math.floor(Math.random() * UKRAINIAN_REGIONS.length)]);

    useEffect(() => {
      const token = localStorage.getItem('token');
      if (!token) {
          setError("Потрібна авторизація для перегляду статистики.");
          setLoading(false);
          return;
      }

      fetch('http://localhost:3000/api/user/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      .then(res => {
          if (!res.ok) throw new Error("Помилка завантаження даних. Спробуйте увійти знову.");
          return res.json();
      })
      .then(data => {
        setStats(data);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
    }, []);

    if (loading) return h('p', { style: { textAlign: 'center', margin: '40px 0' } }, "Завантаження даних...");
    if (error) return h('p', { className: 'error-message' }, "Помилка: " + error);

    const { profile, postCount, replyCount, userPosts } = stats; 
    
    const { rank, color } = getUserRank(profile.created_at, postCount);
    
    const createdAtDate = new Date(profile.created_at);
    const now = new Date();
    const timeDiff = Math.abs(now.getTime() - createdAtDate.getTime());
    const daysActive = Math.ceil(timeDiff / (1000 * 3600 * 24)); // Кількість днів

    const formattedBday = profile.bday 
        ? new Date(profile.bday).toLocaleDateString('uk-UA') 
        : 'Не вказано';

    return h(Fragment, null, 
      
      h('div', { className: 'profile-header-card appear-from-top', style: { animationDelay: '0s' } },
          h('img', { 
              src: '/img/3177440.png', // Дефолтне зображення
              alt: 'Аватар користувача', 
              className: 'profile-avatar' 
          }),
          h('div', { className: 'profile-info' },
              h('h2', null, profile.username),
              h('p', { className: 'user-email' }, profile.email),
              h('p', { className: 'user-since' }, 
                "На форумі з: ", 
                h('strong', null, new Date(profile.created_at).toLocaleDateString('uk-UA'))
              ),
              // НОВІ ПОЛЯ
              h('div', { className: 'additional-info' },
                  h('span', null, "ДН: ", h('strong', null, formattedBday)),
                  h('span', null, "Стать: ", h('strong', null, mockGender)),
                  h('span', null, "Область: ", h('strong', null, mockRegion))
              )
          ),
          h('div', { className: 'profile-rank-wrap' },
              h('span', { className: 'profile-rank', style: { backgroundColor: color } }, rank)
          )
      ),

      h('div', { className: "stats-grid" }, 
        
        h(StatCard, { 
            title: "Всього взаємодій", 
            value: postCount + replyCount, 
            type: 'primary', 
            index: 1 
        }),
        
        h(StatCard, { 
            title: "Дописів", 
            value: postCount, 
            type: 'small', 
            index: 2 
        }),

        h(StatCard, { 
            title: "Відповідей", 
            value: replyCount, 
            type: 'small', 
            index: 3 
        }),

        h(StatCard, { 
            title: "Дні на форумі", 
            value: daysActive, 
            type: 'small', 
            index: 4 
        }),
      ),

      h('section', { className: 'user-posts-section appear-from-top', style: { animationDelay: '0.5s' } }, 
        h('h2', { className: 'section-title' }, `Мої останні ${userPosts.length} дописів`),
        
        userPosts.length > 0
          ? h('div', { className: 'user-posts-list' },
              userPosts.map(post => h(UserPostItem, { post: post, key: post.id }))
            )
          : h('p', { className: 'empty-state' }, "Ви ще не створили жодного допису."),

        h('div', { className: 'forum-cta-wrap' },
            h('a', { className: 'forum-cta-btn', href: 'messages.html' }, "→ Перейти на Форум")
        )
      )
    );
  }

  const container = document.getElementById('react-dashboard-root');
  if (container && ReactDOM) {
    ReactDOM.render(
      h(StrictMode, null, h(UserStatsDashboard, null)),
      container
    );
  }
})();