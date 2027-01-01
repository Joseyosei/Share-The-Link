import { Heart } from "lucide-react";

interface TipJarProps {
  username: string;
  suggestedAmounts?: number[];
  customMessage?: string;
  currency?: string;
  textColor?: string;
  creatorId?: string;
}

/**
 * Profile tip checkout is not currently connected. Preserve the creator's
 * message without collecting amounts, names, or a message that cannot be sent.
 * Only a verified checkout + signed receipt may enable payment actions later.
 */
export const TipJar = ({ customMessage = "Support my work!", textColor = "text-foreground" }: TipJarProps) => (
  <section className="w-full max-w-xs mx-auto mt-4 rounded-2xl border border-current/20 p-4 space-y-2" aria-label="Tip Jar">
    <div className="flex items-center gap-2">
      <Heart className="w-4 h-4 text-pink-400" aria-hidden="true" />
      <span className={`text-sm font-medium ${textColor}`}>{customMessage}</span>
    </div>
    <p role="status" className={`text-sm ${textColor}`}>Tip payments are not available at the moment. No payment will be taken.</p>
  </section>
);
