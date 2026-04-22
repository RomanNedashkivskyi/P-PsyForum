(function () {
    const container = document.getElementById('forumList');
    const composeForm = document.getElementById('composeForm');
    const composeModal = document.getElementById('composeModal');
    
    function esc(s) { 
        return (s || '').replace(/[&<>"']/g, m => ({ 
            '&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"\'":"&#39;" 
        })[m]); 
    }

    function renderReply(reply) {
        const authorUsername = reply.username || 'Анонім';
        const time = new Date(reply.created_at).toLocaleString('uk-UA', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
        
        return `
            <div class="reply-item">
                <img class="avatar reply-avatar" src="/img/3177440.png" alt="avatar">
                <div class="reply-content-wrap">
                    <strong>${esc(authorUsername)}</strong> 
                    · <span class="reply-time">${time}</span>
                    <div class="reply-content-text">${esc(reply.content)}</div>
                </div>
            </div>
        `;
    }

    function renderPost(post){
        const author = post.author?.username || 'Анонім';
        const time = new Date(post.created_at).toLocaleString('uk-UA', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

        const totalReplies = post.replies?.length || 0;
        const repliesHtml = (post.replies || [])
            .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
            .map(renderReply)
            .join('');
        
        const el = document.createElement('article');
        el.className = 'post';
        el.dataset.postId = post.id;
        
        el.innerHTML = `
        <img class="avatar" src="/img/3177440.png" alt="avatar">
        <div class="post-content">
            <div class="post-head">
            <strong class="post-author">${esc(author)}</strong>
            <span class="post-time">· ${esc(time)}</span>
            </div>

            <div class="post-body">
            <h3 class="post-title">${esc(post.title)}</h3>
            <div class="post-excerpt">${esc(post.content)}</div>

            <div class="post-controls">
                <button class="btn small show-more">Показати більше</button>
                </div>

            <div class="reply-area">
                <textarea class="reply-input" placeholder="Ваша відповідь..." rows="4"></textarea>
                <div class="reply-actions">
                <label class="inline"><input type="checkbox" class="reply-anon"> Анонімно</label>
                <button class="btn small send-reply" disabled>Відправити</button>
                </div>
            </div>
            
            <div class="replies-section">
                <div class="replies-toggle" data-count="${totalReplies}" ${totalReplies === 0 ? 'hidden' : ''}>
                    ${totalReplies} відповідей <span class="arrow-icon">▼</span>
                </div>

                <div class="replies" hidden>
                    ${repliesHtml} 
                </div>
            </div>
            
            </div>
        </div>
        `;

        const showMoreBtn = el.querySelector('.show-more');
        const excerptEl = el.querySelector('.post-excerpt');
        if (post.content.length > 200) { 
            excerptEl.classList.add('clamped');
            showMoreBtn.style.display = 'inline-block';
        } else {
             showMoreBtn.style.display = 'none';
        }
        
        showMoreBtn.onclick = () => {
             const isExpanded = excerptEl.classList.toggle('expanded');
             excerptEl.classList.toggle('clamped', !isExpanded);
             showMoreBtn.textContent = isExpanded ? 'Приховати' : 'Показати більше';
        }

        const replyTextarea = el.querySelector('.reply-input');
        const sendBtn = el.querySelector('.send-reply');

        if (replyTextarea && sendBtn) {
            replyTextarea.addEventListener('input', (e) => {
                sendBtn.disabled = e.target.value.trim().length === 0;
            });
        }
        
        const repliesToggle = el.querySelector('.replies-toggle');
        const repliesContainer = el.querySelector('.replies');

        if (repliesToggle && repliesContainer) {
            repliesToggle.addEventListener('click', () => {
                const isHidden = repliesContainer.hasAttribute('hidden');
                const arrow = repliesToggle.querySelector('.arrow-icon');
                
                if (isHidden) {
                    repliesContainer.removeAttribute('hidden');
                    arrow.textContent = '▲';
                } else {
                    repliesContainer.setAttribute('hidden', '');
                    arrow.textContent = '▼';
                }
            });
        }
        
        return el;
    }

    async function loadPosts() {
        if (!container) return;

        try {
            const res = await fetch("http://localhost:3000/api/posts"); 
            if (!res.ok) throw new Error("Server returned " + res.status);

            const data = await res.json();
            container.innerHTML = ""; 

            if (!data.posts || data.posts.length === 0) {
                container.innerHTML = `<p class="no-posts">Поки що немає жодного повідомлення 😢</p>`;
                return;
            }

            data.posts.forEach(post => container.appendChild(renderPost(post)));

        } catch (err) {
            console.error("LOAD POSTS ERROR:", err);
            container.innerHTML = `<p class="error-msg">Помилка завантаження постів. Перевірте, чи працює сервер Node.js та чи правильна структура бази даних.</p>`;
        }
    }

    if (composeForm && composeModal) {
        composeForm.addEventListener('submit', async (e) => {
            e.preventDefault(); 
            
            const submitBtn = composeForm.querySelector('button[type="submit"]');
            const formData = new FormData(composeForm);
            const title = formData.get('subject');
            const content = formData.get('body');
            const anonymous = formData.get('anonymous') === 'on';
            const token = localStorage.getItem('token');

            if (!token) return alert('Потрібна авторизація. Спробуйте увійти знову.');
            if (!title || !content) return alert('Заповніть тему та текст повідомлення.');

            try {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Публікація...';

                const res = await fetch('http://localhost:3000/api/posts', {
                    method: 'POST',
                    headers: { 
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`
                    },
                    body: JSON.stringify({ title, content, anonymous })
                });

                if (!res.ok) {
                    const errData = await res.json();
                    throw new Error(errData.message || 'Помилка сервера');
                }

                composeForm.reset();
                composeModal.setAttribute('hidden', '');
                composeModal.setAttribute('aria-hidden', 'true');
                composeModal.classList.remove('is-open'); 
                
                await loadPosts(); 
                
            } catch (err) {
                alert('Помилка створення поста: ' + err.message);
            } finally {
                submitBtn.disabled = false;
                submitBtn.textContent = 'Опублікувати';
            }
        });
    }

    if (container) {
        container.addEventListener('click', async (e) => {

            const sendBtn = e.target.closest('.send-reply');
            if (sendBtn) {
                const post = sendBtn.closest('.post');
                const postId = post.dataset.postId;
                const textarea = post.querySelector('.reply-input');
                const text = (textarea.value || '').trim();
                
                const usernameEl = document.querySelector('.user-info strong'); 
                const currentUsername = usernameEl ? usernameEl.textContent : 'Ви'; 

                if (!text) return alert('Введіть текст відповіді.');
                
                const token = localStorage.getItem('token');
                if (!token) { alert('Потрібно увійти, щоб відповісти.'); return; }

                try {
                    sendBtn.disabled = true;
                    
                    const res = await fetch(`http://localhost:3000/api/posts/${postId}/replies`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
                        body: JSON.stringify({ content: text })
                    });
                    const j = await res.json();
                    if (!res.ok) throw new Error(j.message || 'Server error');

                    const repliesWrap = post.querySelector('.replies');
                    const newReply = {
                        username: currentUsername,
                        content: text,
                        created_at: new Date().toISOString()
                    };
                    
                    const newReplyHtml = renderReply(newReply); 
                    repliesWrap.insertAdjacentHTML('afterbegin', newReplyHtml); 

                    const repliesToggle = post.querySelector('.replies-toggle');
                    let newTotalCount = (Number(repliesToggle.dataset.count) || 0) + 1;
                    repliesToggle.dataset.count = newTotalCount;
                    
                    if (repliesToggle) {
                        
                        repliesToggle.innerHTML = `${newTotalCount} відповідей <span class="arrow-icon">▲</span>`;
                        repliesToggle.removeAttribute('hidden');
                    }
                    repliesWrap.removeAttribute('hidden');
                    

                    textarea.value = '';
                    sendBtn.disabled = true;

                } catch (err) {
                    console.error('sendReply', err);
                    alert('Не вдалося відправити відповідь: ' + (err.message || 'error'));
                } finally {
                    sendBtn.disabled = false;
                }
                return;
            }
        });
    }

    window.loadPosts = loadPosts;

    document.addEventListener('DOMContentLoaded', loadPosts);

})();