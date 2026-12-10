import { Link } from 'react-router-dom';
import { Badge, Card, PageHeader } from '../components/ui';
import { PublicHeader } from '../components/PublicHeader';

const policyRepo = 'https://github.com/lokiqw/Navigator/blob/main/docs/security';

export default function SecurityPoliciesPage() {
  return (
    <div className="min-h-screen">
      <PublicHeader />
      <main className="page-shell py-10 max-w-4xl mx-auto">
        <PageHeader
          title="Политики безопасности"
          subtitle="Документы, которые пользователь принимает при регистрации в T-Via."
        />

        <div className="space-y-5">
          <Card>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge tone="yellow">TVIA-SEC-POL-01</Badge>
              <Badge>Версия 1.0</Badge>
              <Badge>10.12.2026</Badge>
            </div>
            <h2 className="text-xl font-extrabold">Политика информационной безопасности T-Via</h2>
            <p className="text-sm muted mt-3 leading-6">
              Определяет цели, принципы и меры защиты персональных данных: минимизацию состава данных,
              разграничение доступа по ролям, хранение паролей только в виде argon2-хешей, журналирование
              действий, сроки хранения и порядок реагирования на инциденты.
            </p>
            <a
              href={`${policyRepo}/01-information-security-policy.md`}
              target="_blank"
              rel="noreferrer"
              className="text-link inline-block mt-3"
            >
              Полный текст документа
            </a>
          </Card>

          <Card>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge tone="yellow">TVIA-SEC-AUP-02</Badge>
              <Badge>Версия 1.0</Badge>
              <Badge>10.12.2026</Badge>
            </div>
            <h2 className="text-xl font-extrabold">Политика пользования T-Via</h2>
            <p className="text-sm muted mt-3 leading-6">
              Правила работы с аккаунтом и контентом: указывать достоверные данные, использовать уникальный
              пароль не короче 8 символов, не передавать аккаунт третьим лицам, не публиковать чужие
              персональные данные, не обходить защиту, не распространять вредоносное ПО, спам и не собирать
              данные платформы автоматически. Для пользователей 14–17 лет принятие Политики подтверждает
              законный представитель.
            </p>
            <a
              href={`${policyRepo}/02-acceptable-use-policy.md`}
              target="_blank"
              rel="noreferrer"
              className="text-link inline-block mt-3"
            >
              Полный текст документа
            </a>
          </Card>

          <Card>
            <h2 className="section-title mb-3">Что подтверждается при регистрации</h2>
            <ul className="space-y-2 text-sm leading-6">
              <li>• Пользователь ознакомился с Политикой информационной безопасности и Политикой пользования и принимает их.</li>
              <li>• Пользователь согласен на обработку персональных данных на условиях Политики информационной безопасности.</li>
              <li>• Пользователь обязуется хранить пароль в тайне, не передавать аккаунт и сообщать о подозрении на компрометацию.</li>
              <li>• Для пользователей 14–17 лет согласие на обработку данных и принятие Политик подтверждает законный представитель.</li>
              <li>• Факт принятия, версия документа и дата фиксируются в системе.</li>
            </ul>
          </Card>

          <p className="text-xs muted">
            Документы опубликованы в статусе проекта к утверждению. Перед промышленной эксплуатацией
            требуется утверждение оператором и юридическая экспертиза.
          </p>
        </div>

        <div className="mt-6">
          <Link to="/register" className="text-link">
            ← Вернуться к регистрации
          </Link>
        </div>
      </main>
    </div>
  );
}
