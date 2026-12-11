import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CareerTestId,
  TEST_ACHIEVEMENTS,
  TEST_ACHIEVEMENT_FOR_TEST,
  TestAchievementKey,
} from '@tvia/contracts';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { CAREER_TESTS, CareerTest, profilePercent, scoreTest } from '../data/career-tests';
import { AchievementBadge } from '../components/AchievementBadge';
import { Badge, Button, Card, PageHeader, ProgressBar, Spinner } from '../components/ui';

interface ProgramItem {
  id: string;
  title: string;
  duration?: string | null;
  organization?: { name: string; type?: string | null; city?: string | null } | null;
}

interface ProfileData {
  region?: string | null;
}

interface GeoData {
  cities: Array<{ name: string; region: string }>;
  regions: string[];
  subjects: string[];
}

interface TestAchievementResponse {
  unlocked: TestAchievementKey[];
  achievements: Array<{ id: string; title: string; result: string; year: number; source?: string }>;
}

const normalize = (value: string) => value.trim().toLowerCase().replace(/ё/g, 'е');

const RESULT_KEY = 'tvia_test_result';

function readStoredResult(): { testId: string; answers: string[] } | null {
  try {
    const raw = sessionStorage.getItem(RESULT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { testId?: string; answers?: string[] };
    if (!parsed.testId || !Array.isArray(parsed.answers)) return null;
    const test = CAREER_TESTS.find((item) => item.id === parsed.testId);
    if (!test || parsed.answers.length !== test.questions.length) return null;
    return { testId: parsed.testId, answers: parsed.answers };
  } catch {
    return null;
  }
}

function locationQuery(city: string, area: string): string {
  if (city) return `&city=${encodeURIComponent(city)}`;
  if (area) return `&area=${encodeURIComponent(area)}`;
  return '';
}

export default function CareerTestsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTest = CAREER_TESTS.find((test) => test.id === searchParams.get('test')) ?? null;
  const [storedResult] = useState(() => (requestedTest ? null : readStoredResult()));
  const [activeTestId, setActiveTestId] = useState<string | null>(
    requestedTest?.id ?? storedResult?.testId ?? null,
  );
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>(storedResult?.answers ?? []);
  const [finished, setFinished] = useState(Boolean(storedResult));
  const activeTest = CAREER_TESTS.find((test) => test.id === activeTestId) ?? null;

  function startTest(test: CareerTest) {
    sessionStorage.removeItem(RESULT_KEY);
    setActiveTestId(test.id);
    setStep(0);
    setAnswers([]);
    setFinished(false);
  }

  function choose(profileId: string) {
    if (!activeTest) return;
    const nextAnswers = [...answers, profileId];
    setAnswers(nextAnswers);
    if (step + 1 >= activeTest.questions.length) {
      try {
        sessionStorage.setItem(
          RESULT_KEY,
          JSON.stringify({ testId: activeTest.id, answers: nextAnswers }),
        );
      } catch {}
      setFinished(true);
      return;
    }
    setStep(step + 1);
  }

  function back() {
    if (step === 0) {
      setActiveTestId(null);
      setSearchParams({}, { replace: true });
      return;
    }
    setAnswers((prev) => prev.slice(0, -1));
    setStep((prev) => prev - 1);
  }

  function restart() {
    sessionStorage.removeItem(RESULT_KEY);
    setSearchParams({}, { replace: true });
    setActiveTestId(null);
    setStep(0);
    setAnswers([]);
    setFinished(false);
  }

  if (!activeTest) {
    return (
      <div>
        <PageHeader
          title="Профтесты"
          subtitle="Пройдите короткий тест, чтобы увидеть подходящие направления, а затем — вузы и колледжи в вашем городе."
        />
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 mb-5 text-sm muted">
          Тесты составлены для T-Via и опираются на популярные профориентационные подходы: интересы, склонности и
          предпочтительный формат работы.
        </div>
        <div className="grid md:grid-cols-2 gap-4">
          {CAREER_TESTS.map((test) => {
            const badge = TEST_ACHIEVEMENT_FOR_TEST[test.id as CareerTestId];
            return (
              <Card key={test.id} className="flex flex-col">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="yellow">{test.duration}</Badge>
                    <Badge>{test.questions.length} вопросов</Badge>
                  </div>
                  <AchievementBadge badge={badge} size={56} />
                </div>
                <h2 className="text-xl font-extrabold leading-tight">{test.title}</h2>
                <div className="text-sm muted mt-1">{test.subtitle}</div>
                <p className="text-sm text-[var(--color-text)] mt-3 flex-1">{test.description}</p>
                <div className="flex flex-wrap gap-2 mt-4">
                  {test.tags.map((tag) => (
                    <span key={tag} className="text-xs muted">
                      #{tag}
                    </span>
                  ))}
                </div>
                <Button className="mt-5" onClick={() => startTest(test)}>
                  Начать тест
                </Button>
              </Card>
            );
          })}
        </div>
      </div>
    );
  }

  if (finished) {
    return <TestResult test={activeTest} answers={answers} onRestart={restart} />;
  }

  const question = activeTest.questions[step];

  return (
    <div>
      <PageHeader
        title={activeTest.title}
        subtitle={`Вопрос ${step + 1} из ${activeTest.questions.length}`}
      />
      <div className="mb-5 max-w-2xl">
        <ProgressBar value={(step / activeTest.questions.length) * 100} />
      </div>
      <Card className="max-w-2xl">
        <h2 className="text-xl font-extrabold mb-4 leading-snug">{question.question}</h2>
        <div className="space-y-2">
          {question.options.map((option) => (
            <button
              key={option.text}
              type="button"
              className="w-full text-left rounded-xl border border-[var(--color-border)] px-4 py-3 hover:bg-[var(--color-surface-hover)]"
              onClick={() => choose(option.profile)}
            >
              {option.text}
            </button>
          ))}
        </div>
      </Card>
      <div className="mt-4 flex items-center justify-between max-w-2xl">
        <Button variant="ghost" onClick={back}>
          Назад
        </Button>
        <span className="text-xs muted">{activeTest.duration}</span>
      </div>
    </div>
  );
}

function TestResult({
  test,
  answers,
  onRestart,
}: {
  test: CareerTest;
  answers: string[];
  onRestart: () => void;
}) {
  const { user } = useAuth();
  const ranked = scoreTest(test, answers);
  const top = ranked[0]!;
  const second = ranked[1];
  const queryClient = useQueryClient();
  const award = useMutation({
    mutationFn: () =>
      api.post<TestAchievementResponse>('/me/profile/achievements/test', {
        testId: test.id,
        testTitle: test.title,
        result: `Направление: ${top.profile.title}`,
        subjectArea: top.profile.subject,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
  const awarded = useRef(false);
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const defaultsApplied = useRef(false);

  useEffect(() => {
    if (awarded.current || !user) return;
    awarded.current = true;
    award.mutate();
  }, [user]);

  const profile = useQuery({
    queryKey: ['profile'],
    queryFn: () => api.get<ProfileData>('/me/profile'),
    enabled: Boolean(user),
  });

  const geo = useQuery({
    queryKey: ['catalog-geo'],
    queryFn: () => api.get<GeoData>('/opportunities/geo'),
    staleTime: 60 * 60 * 1000,
  });

  useEffect(() => {
    if (defaultsApplied.current || !profile.data || !geo.data) return;
    defaultsApplied.current = true;
    const value = profile.data.region ?? '';
    const normalized = normalize(value);
    const profileCity = geo.data.cities.find((item) => normalize(item.name) === normalized);
    if (profileCity) {
      setCity(profileCity.name);
      return;
    }
    const profileRegion = geo.data.regions.find((item) => normalize(item) === normalized);
    if (profileRegion) setArea(profileRegion);
  }, [profile.data, geo.data]);

  const location = locationQuery(city, area);
  const subject = top.profile.subject;

  const universities = useQuery({
    queryKey: ['test-universities', subject, city, area],
    queryFn: () =>
      api.get<{ items: ProgramItem[] }>(
        `/opportunities?group=education&institution=university&limit=24&subject=${encodeURIComponent(subject)}${location}`,
      ),
    enabled: Boolean(subject),
  });

  const colleges = useQuery({
    queryKey: ['test-colleges', subject, city, area],
    queryFn: () =>
      api.get<{ items: ProgramItem[] }>(
        `/opportunities?group=education&institution=college&limit=24&subject=${encodeURIComponent(subject)}${location}`,
      ),
    enabled: Boolean(subject),
  });

  const universityItems = (universities.data?.items ?? []).slice(0, 6);
  const collegeItems = (colleges.data?.items ?? []).slice(0, 6);
  const loading = universities.isLoading || colleges.isLoading;
  const locationLabel = city || area || 'по всей России';
  const catalogLink = `/catalog?subject=${encodeURIComponent(subject)}`;

  return (
    <div>
      <PageHeader
        title={top.profile.title}
        subtitle={`Результат теста «${test.title}»`}
        action={<Badge tone="yellow">{profilePercent(top.score, answers.length)}% совпадения</Badge>}
      />

      <Card className="mb-5">
        <p className="text-[var(--color-text)]">{top.profile.description}</p>
        <div className="grid sm:grid-cols-2 gap-4 mt-5">
          {ranked.map((item) => (
            <div key={item.profile.id}>
              <div className="flex justify-between text-sm mb-1">
                <span className="font-semibold">{item.profile.title}</span>
                <span className="muted">{profilePercent(item.score, answers.length)}%</span>
              </div>
              <ProgressBar value={profilePercent(item.score, answers.length)} />
            </div>
          ))}
        </div>
        {second && second.score > 0 ? (
          <div className="text-sm muted mt-4">
            Близкое направление: <span className="font-semibold text-[var(--color-text)]">{second.profile.title}</span>
          </div>
        ) : null}
      </Card>

      {award.data && award.data.unlocked.length > 0 ? (
        <Card className="mb-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="section-title">Достижение получено</h2>
              <div className="text-xs muted mt-1">Сохранено в профиле → «Мои достижения».</div>
            </div>
            <Badge tone="green">+{award.data.unlocked.length}</Badge>
          </div>
          <div className="flex flex-wrap gap-5">
            {award.data.unlocked.map((key) => (
              <div key={key} className="w-28 text-center">
                <AchievementBadge badge={key} size={88} />
                <div className="text-sm font-semibold mt-2">{TEST_ACHIEVEMENTS[key].title}</div>
                <div className="text-[11px] muted leading-tight mt-1">{TEST_ACHIEVEMENTS[key].description}</div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="section-title">Где учиться: {locationLabel}</h2>
            <div className="text-xs muted mt-1">Вузы и колледжи с программами по направлению «{subject}».</div>
          </div>
          <select
            className="select max-w-xs"
            value={city}
            onChange={(event) => {
              setCity(event.target.value);
              setArea('');
            }}
            aria-label="Город"
          >
            <option value="">Любой город</option>
            {(geo.data?.cities ?? []).map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        {loading ? <Spinner label="Ищем программы в вашем городе…" /> : null}

        {!loading ? (
          <div className="space-y-5">
            {universityItems.length > 0 ? (
              <div>
                <div className="text-sm font-bold text-[var(--color-accent)] mb-2">Вузы</div>
                <div className="grid md:grid-cols-2 gap-2">
                  {universityItems.map((item) => (
                    <ProgramLink key={item.id} item={item} />
                  ))}
                </div>
              </div>
            ) : null}

            {collegeItems.length > 0 ? (
              <div>
                <div className="text-sm font-bold text-[var(--color-accent)] mb-2">Колледжи и СПО</div>
                <div className="grid md:grid-cols-2 gap-2">
                  {collegeItems.map((item) => (
                    <ProgramLink key={item.id} item={item} />
                  ))}
                </div>
              </div>
            ) : null}

            {universityItems.length === 0 && collegeItems.length === 0 ? (
              <div className="text-sm muted">
                В выбранном городе пока нет программ этого направления. Посмотрите все варианты в каталоге.
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-5">
          <Link to={catalogLink} className="text-link">
            Все возможности направления →
          </Link>
        </div>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Button onClick={onRestart}>Пройти другой тест</Button>
      </div>
    </div>
  );
}

function ProgramLink({ item }: { item: ProgramItem }) {
  return (
    <Link
      to={`/catalog/${item.id}`}
      className="block rounded-xl border border-[var(--color-border)] px-3 py-2 hover:bg-[var(--color-surface-hover)]"
    >
      <div className="font-semibold text-sm leading-snug">{item.title}</div>
      <div className="text-xs muted mt-1">
        {item.organization?.name ?? 'Организатор'}
        {item.duration ? ` · ${item.duration}` : ''}
      </div>
    </Link>
  );
}
