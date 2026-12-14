// 친구 수첩은 게시판과 별개로 동작한다.
async function openFriendBook(book) {
    const response = await fetch('/friends/catalog.json');
    if (!response.ok) throw new Error('친구 수첩을 불러올 수 없습니다.');
    const friends = await response.json();
    friends.sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    const picker = book.querySelector('select');
    const picture = book.querySelector('.guest-picture');
    const profile = book.querySelector('.friend-portrait');
    const announce = book.querySelector('.guest-name');
    const origin = 'https://www.sanrio.co.jp';
    for (const friend of friends) {
        picker.add(new Option(friend.name, friend.id));
    }
    function showFriend(index) {
        const friend = friends[index];
        picker.selectedIndex = index;
        picture.hidden = false;
        picture.src = origin + friend.image;
        profile.href = origin + '/characters/' + friend.id + '/';
        profile.setAttribute('aria-label', friend.name + ' 공식 프로필');
        announce.textContent = friend.name;
    }
    picture.addEventListener('error', () => { picture.hidden = true; });
    picker.addEventListener('change', () => showFriend(picker.selectedIndex));
    book.querySelector('.next-friend').addEventListener('click', () => {
        showFriend((picker.selectedIndex + 1) % friends.length);
    });
    book.querySelector('.friend-count').textContent = friends.length + '개 프로필';
    showFriend(Math.max(0, friends.findIndex(friend => friend.id === book.dataset.first)));
    book.querySelector('.book-controls').hidden = false;
}

const book = document.querySelector('.friend-book');
if (book) openFriendBook(book).catch(() => { /* 오프라인에서도 공식 도감 링크를 제공한다. */ });
