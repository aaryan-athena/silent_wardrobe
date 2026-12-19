import { ButtonLink, Logo } from '../components/ui';

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div>
        <Logo className="mb-10 justify-center" />
        <h1 className="display text-4xl">This page is not here.</h1>
        <p className="mt-3 text-taupe">If you were sent a private link, please open it exactly as it was shared with you.</p>
        <ButtonLink to="/" variant="secondary" className="mt-8">Back to Silent Closet</ButtonLink>
      </div>
    </div>
  );
}
