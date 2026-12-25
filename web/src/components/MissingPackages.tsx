import { installCommand, missingPackages } from '@so/shared';

/** I pacchetti di R che mancano, prima di scoprirlo da un errore. */
export const MissingPackages = ({ names = [] }: { names?: string[] }) => (names.length === 0 ? null : (
  <p class="warnings" role="note">
    {`${missingPackages(names)}: gli esercizi che ne hanno bisogno non si possono correggere. In R dai ${installCommand(names)} e riprova: non serve riavviare l’app.`}
  </p>
));
