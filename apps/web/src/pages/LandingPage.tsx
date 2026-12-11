import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { PublicHeader } from '../components/PublicHeader';

const opportunities = [
  {
    title: 'Поступление',
    text: 'Например, у вас ЕГЭ по информатике — 85 баллов и диплом призёра олимпиады. Платформа покажет, где этого достаточно, а где нужен ещё один экзамен.',
    details: ['Специальность, город и стоимость', 'Экзамены и проходной ориентир', 'Сроки подачи документов'],
  },
  {
    title: 'Олимпиады и конкурсы',
    text: 'Например, для 9 класса есть олимпиада по информатике до 20 января. Вы увидите, какие программы учитывают её результат и что нужно сделать до регистрации.',
    details: ['Класс, предмет и уровень', 'Обязательные условия участия', 'Связь с несколькими программами'],
  },
  {
    title: 'Стажировки',
    text: 'Например, вы учитесь на 2 курсе СПО, знаете Python и можете выделить 6 часов в неделю. Сервис проверит курс, навыки, формат и этапы отклика.',
    details: ['Требования по важности', 'Формат и доступное время', 'Отклик, тестовое и собеседование'],
  },
];

const steps = [
  {
    number: '1',
    title: 'Заполните профиль',
    text: 'Укажите класс или курс, предметы, навыки, результаты экзаменов, бюджет и время на подготовку.',
  },
  {
    number: '2',
    title: 'Сравните варианты',
    text: 'Проверьте, какие программы закрывают ваши условия, где не хватает балла или документа и когда заканчивается регистрация.',
  },
  {
    number: '3',
    title: 'Действуйте по плану',
    text: 'Получите последовательность задач: сдать экзамен, подать заявку, подготовить проект или отправить отклик.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="public-page">
      <PublicHeader />

      <main>
        <section className="landing-hero page-shell">
          <div className="landing-hero__copy">
            <h1>
              Путь, ведущий
              <br />
              к цели
            </h1>
            <p className="landing-hero__lead">
              Сравнивайте вузы, колледжи, олимпиады, конкурсы и стажировки по
              своим интересам, навыкам, бюджету и доступному времени.
            </p>
            <div className="landing-hero__actions">
              <Link to={user ? '/dashboard' : '/register'} className="btn btn-primary btn-lg">
                {user ? 'Открыть личный кабинет' : 'Начать с профиля'}
              </Link>
              <Link to="/catalog" className="text-link">
                Смотреть каталог без регистрации
              </Link>
              <Link to="/login" className="text-link">
                Уже есть аккаунт
              </Link>
            </div>
          </div>

          <div className="landing-hero__aside" aria-label="Пример подбора возможности">
            <div className="route-preview__top">
              <span className="route-preview__label">Пример подбора</span>
              <span className="route-preview__progress">92 балла</span>
            </div>

            <div className="profile-preview">
              <span>2 курс СПО</span>
              <span>Python</span>
              <span>6 часов в неделю</span>
            </div>

            <h2>Стажировка Junior Backend Developer</h2>
            <p className="route-preview__fit">Совпадают курс, навыки и учебный проект</p>

            <div className="match-list">
              <div>
                <strong>Подходит</strong>
                <span>2 курс, Python 2+, проект</span>
              </div>
              <div>
                <strong>Следующий шаг</strong>
                <span>Отправить отклик до 24 января</span>
              </div>
            </div>
          </div>
        </section>

        <section id="opportunities" className="page-shell landing-section">
          <div className="section-heading">
            <span className="eyebrow">Одна точка входа</span>
            <h2>Что можно найти</h2>
          </div>
          <div className="feature-grid">
            {opportunities.map((item) => (
              <article key={item.title} className="feature-card">
                <h3>{item.title}</h3>
                <p>{item.text}</p>
                <ul className="feature-card__details">
                  {item.details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="page-shell landing-section">
          <div className="section-heading section-heading--center">
            <span className="eyebrow">Как это работает</span>
            <h2>Три шага к понятному маршруту</h2>
          </div>
          <div className="steps-grid">
            {steps.map((item) => (
              <article key={item.number} className="step-card">
                <span className="step-card__number">{item.number}</span>
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="audience" className="page-shell landing-section landing-section--last">
          <div className="audience-card">
            <div>
              <span className="eyebrow">Для кого</span>
              <h2>Если важно не упустить возможность</h2>
            </div>
            <p>
              Для школьников, выбирающих вуз или колледж, и студентов СПО,
              которым нужны олимпиады, конкурсы и стажировки.
            </p>
            <Link to={user ? '/dashboard' : '/register'} className="btn btn-primary">
              {user ? 'Перейти в кабинет' : 'Создать профиль'}
            </Link>
          </div>
        </section>
      </main>

      <footer className="public-footer page-shell">
        <span>T-Via</span>
        <span>Навигатор образовательных и карьерных возможностей</span>
      </footer>
    </div>
  );
}
