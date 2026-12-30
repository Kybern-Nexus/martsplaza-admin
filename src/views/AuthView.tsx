import { useAdmin } from "../context/AdminContext";
import { MfaVerifyView } from "./MfaVerifyView";
import { SignInView } from "./SignInView";

export function AuthView() {
  const { access } = useAdmin();
  return access ? <MfaVerifyView /> : <SignInView />;
}
