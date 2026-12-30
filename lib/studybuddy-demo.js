// Sample answers used only on Vercel preview deployments (VERCEL_ENV=preview) with ?demo=1,
// so the StudyBuddy screens can be checked without an AI key or a signed-in account. Never active in production.
export function demoEnabled() {
  return process.env.VERCEL_ENV === 'preview'
}

const CHAT = {
  tr: "### Kısa cevap\nReact'te **state**, bir bileşenin hafızasıdır. Değiştiğinde React ekranı yeniden çizer.\n\n### Nasıl çalışır?\n1. `useState` ile bir değer ve onu değiştiren fonksiyon alırsın\n2. Fonksiyonu çağırdığında React bileşeni yeniden çizer\n3. Ekranda her zaman güncel değer görünür\n\n```jsx\nimport { useState } from 'react'\n\nexport default function Counter() {\n  const [count, setCount] = useState(0)\n  return <button onClick={() => setCount(count + 1)}>Tıklandı: {count}</button>\n}\n```\n\n| Kavram | Nereden gelir? | Kim değiştirir? |\n|---|---|---|\n| state | bileşenin içinden | bileşenin kendisi |\n| props | üst bileşenden | üst bileşen |\n\n> İpucu: state'i doğrudan değiştirme, her zaman `setCount` kullan.\n\nSence butona 3 kez hızlıca basarsan `count` kaç olur?\n\n[[next]] useEffect ne işe yarar? || Props ile state farkını örnekle göster || Bir yapılacaklar listesi yapalım mı?",
  en: "### Short answer\nIn React, **state** is a component's memory. When it changes, React redraws the screen.\n\n### How it works\n1. `useState` gives you a value and a function to change it\n2. Calling the function makes React redraw the component\n3. The screen always shows the latest value\n\n```jsx\nimport { useState } from 'react'\n\nexport default function Counter() {\n  const [count, setCount] = useState(0)\n  return <button onClick={() => setCount(count + 1)}>Clicked: {count}</button>\n}\n```\n\n| Concept | Comes from | Changed by |\n|---|---|---|\n| state | inside the component | the component itself |\n| props | the parent | the parent |\n\n> Tip: never change state directly, always use `setCount`.\n\nWhat do you think `count` will be if you click the button 3 times quickly?\n\n[[next]] What does useEffect do? || Show props vs state with an example || Shall we build a to-do list?",
}

export function demoChatStream(lang) {
  const text = CHAT[lang] || CHAT.en
  const parts = text.match(/[\s\S]{1,24}/g) || []
  const encoder = new TextEncoder()
  let i = 0
  return new ReadableStream({
    async pull(controller) {
      if (i >= parts.length) { controller.close(); return }
      await new Promise((r) => setTimeout(r, 25))
      controller.enqueue(encoder.encode(parts[i++]))
    },
  })
}

export function demoResult(mode, lang) {
  const tr = lang === 'tr'
  if (mode === 'quiz') {
    return {
      title: tr ? 'React state temelleri' : 'React state basics',
      questions: [
        { q: tr ? 'useState neyi döndürür?' : 'What does useState return?', options: tr ? ['Sadece değer', 'Değer ve onu değiştiren fonksiyon', 'Bir Promise', 'Bileşenin HTML kodu'] : ['Only the value', 'The value and a function to change it', 'A Promise', 'The component HTML'], answer: 1, why: tr ? 'useState bir dizi döndürür: güncel değer ve onu değiştiren fonksiyon.' : 'useState returns an array: the current value and a setter.', level: 'easy' },
        { q: tr ? 'State değişince ne olur?' : 'What happens when state changes?', options: tr ? ['Sayfa yenilenir', 'Hiçbir şey', 'Bileşen yeniden çizilir', 'Sunucu yeniden başlar'] : ['The page reloads', 'Nothing', 'The component re-renders', 'The server restarts'], answer: 2, why: tr ? 'React yalnızca o bileşeni yeniden çizer, sayfa yenilenmez.' : 'React re-renders only that component; the page does not reload.', level: 'medium' },
        { q: tr ? 'Props ile state arasındaki fark nedir?' : 'How do props differ from state?', options: tr ? ['Props üstten gelir, state bileşenin içindedir', 'İkisi aynıdır', 'State üstten gelir', 'Props sadece sayı olabilir'] : ['Props come from the parent, state lives inside', 'They are the same', 'State comes from the parent', 'Props can only be numbers'], answer: 0, why: tr ? 'Props dışarıdan okunur; state bileşenin kendi verisidir.' : 'Props are read from outside; state is the component\'s own data.', level: 'hard' },
      ],
    }
  }
  if (mode === 'cards') {
    return {
      title: tr ? 'React kavramları' : 'React concepts',
      cards: [
        { front: tr ? 'State nedir?' : 'What is state?', back: tr ? 'Bileşenin değişebilen hafızası. Değişince bileşen yeniden çizilir.' : 'A component\'s changeable memory. When it changes, the component re-renders.', hint: tr ? 'useState' : 'useState', example: tr ? 'Sepetteki ürün sayısı' : 'The number of items in a cart' },
        { front: tr ? 'Props nedir?' : 'What are props?', back: tr ? 'Üst bileşenden gelen, okunur veriler.' : 'Read-only data passed down from the parent.', hint: tr ? 'Parametre gibi' : 'Like parameters', example: tr ? '<Button label="Kaydet" />' : '<Button label="Save" />' },
        { front: tr ? 'useEffect ne zaman çalışır?' : 'When does useEffect run?', back: tr ? 'Bileşen ekrana çizildikten sonra ve bağımlılıkları değişince.' : 'After render, and whenever its dependencies change.', hint: tr ? 'Yan etkiler' : 'Side effects', example: tr ? 'Veri çekmek' : 'Fetching data' },
        { front: tr ? 'Key neden gerekir?' : 'Why do lists need keys?', back: tr ? 'React listedeki öğeleri doğru eşleştirip gereksiz çizimi önler.' : 'They let React match list items and avoid wrong re-renders.', hint: tr ? 'Benzersiz' : 'Unique', example: 'key={item.id}' },
      ],
    }
  }
  return {
    title: tr ? '7 günde React temelleri' : 'React basics in 7 days',
    goal: tr ? 'Kendi küçük React uygulamanı yapıp DARTELM\'de paylaşabileceksin.' : 'You will build your own small React app and share it on DARTELM.',
    days: [
      { day: 1, focus: tr ? 'JSX ve bileşenler' : 'JSX and components', tasks: tr ? ['JSX kurallarını oku (10 dk)', 'İlk bileşenini yaz (15 dk)'] : ['Read the JSX rules (10 min)', 'Write your first component (15 min)'], check: tr ? 'Bir bileşen neden büyük harfle başlar?' : 'Why does a component name start with a capital letter?' },
      { day: 2, focus: tr ? 'Props ile veri aktarma' : 'Passing data with props', tasks: tr ? ['Props örneklerini incele (10 dk)', 'Bir kart bileşeni yap (20 dk)'] : ['Study props examples (10 min)', 'Build a card component (20 min)'], check: tr ? 'Props bir bileşenin içinde değiştirilebilir mi?' : 'Can a component change its own props?' },
      { day: 3, focus: tr ? 'State ve olaylar' : 'State and events', tasks: tr ? ['Sayaç uygulaması yap (20 dk)', 'Mini quiz çöz (10 dk)'] : ['Build a counter app (20 min)', 'Take a mini quiz (10 min)'], check: tr ? 'setState neden doğrudan atamadan iyidir?' : 'Why is setState better than direct assignment?' },
    ],
  }
}

export const DEMO_WORK = {
  projects: [{ id: '00000000-0000-4000-8000-000000000001', title: 'DARTELM Mobil Uygulama' }, { id: '00000000-0000-4000-8000-000000000002', title: 'AI destekli fatura aracı' }],
  ideas: [{ id: '00000000-0000-4000-8000-000000000003', title: 'Öğrenciler için proje eşleştirme' }],
}

function textStream(text) {
  const parts = text.match(/[\s\S]{1,24}/g) || []
  const encoder = new TextEncoder()
  let i = 0
  return new ReadableStream({
    async pull(controller) {
      if (i >= parts.length) { controller.close(); return }
      await new Promise((r) => setTimeout(r, 25))
      controller.enqueue(encoder.encode(parts[i++]))
    },
  })
}

export function demoPageStream(lang, page) {
  const title = String((page && page.title) || 'DARTELM').replace(/[\r\n]/g, ' ').slice(0, 80)
  const text = lang === 'tr'
    ? `**Özet:** "${title}" sayfası, DARTELM'de fikir bulup ekip kurmana ve projeni büyütmene yardım eden bölümlerden biri.\n\n- Sayfanın ana amacı ve öne çıkan içerikler burada kısaca toplanır\n- Önemli başlıklar ve sayılar maddeler halinde verilir\n- Sayfada yapabileceğin işler (paylaş, kaydet, katıl) listelenir\n\n**Sonraki adım:** Bu sayfadaki bir fikri kaydet ve StudyBuddy ile ona göre bir çalışma planı çıkar.\n\n[[next]] Bu sayfada ne yapabilirim? || Daha basit anlat || Bunu İngilizceye çevir`
    : `**Summary:** "${title}" is one of the DARTELM pages that helps you find ideas, build a team and grow your project.\n\n- The page's main purpose and highlights are gathered here\n- Key headings and numbers come as short bullets\n- Things you can do on the page (share, save, join) are listed\n\n**Next step:** Save an idea from this page and let StudyBuddy turn it into a study plan.\n\n[[next]] What can I do on this page? || Explain it more simply || Translate this into Turkish`
  return textStream(text)
}

export function demoTranslate(texts) {
  const list = Array.isArray(texts) ? texts.slice(0, 20) : []
  return { items: list.map((t) => ({ text: `🌐 ${String(t).slice(0, 1000)}`, same: false })) }
}
