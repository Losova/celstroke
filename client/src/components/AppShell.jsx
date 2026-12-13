import { Link } from 'react-router-dom';
export default function AppShell({ children, actions, context }) {
  return (
    <div className="shell">
      <header>
        <div className="wrap bar">
          <Link to="/" className="brand">
            <img
              src={import.meta.env.BASE_URL + 'celstroke.svg'}
              width="32"
              height="32"
              alt=""
            />
            Celstroke
          </Link>
          <span className="context">{context}</span>
          <div className="actions">{actions}</div>
        </div>
      </header>
      <main className="wrap">{children}</main>
      <footer className="wrap">
        <span>Duat Realm Studio</span>
        <nav aria-label="Legal">
          {[
            ['Privacy', 'privacy.html'],
            ['Terms', 'terms.html'],
            ['License', 'license.txt'],
            ['Third party notices', 'notices.txt']
          ].map(([text, file]) => (
            <a
              key={file}
              href={import.meta.env.BASE_URL + file}
              target="_blank"
              rel="noreferrer"
            >
              {text}
            </a>
          ))}
        </nav>
      </footer>
    </div>
  );
}
