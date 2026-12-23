// Converts between this app's predicate type and the SDK's XDR form.
import { Claimant } from '@stellar/stellar-sdk';

export function toXdr(predicate) {
  switch (predicate.kind) {
    case 'unconditional':
      return Claimant.predicateUnconditional();
    case 'and':
      return Claimant.predicateAnd(toXdr(predicate.left), toXdr(predicate.right));
    case 'or':
      return Claimant.predicateOr(toXdr(predicate.left), toXdr(predicate.right));
    case 'not':
      return Claimant.predicateNot(toXdr(predicate.inner));
    case 'beforeAbsolute':
      return Claimant.predicateBeforeAbsoluteTime(String(predicate.time));
    case 'beforeRelative':
      return Claimant.predicateBeforeRelativeTime(String(predicate.seconds));
    default:
      throw new Error(`Unknown predicate kind ${predicate.kind}`);
  }
}

export function fromXdr(value) {
  switch (value.type) {
    case 'claimPredicateUnconditional':
      return { kind: 'unconditional' };
    case 'claimPredicateAnd':
    case 'claimPredicateOr': {
      const [left, right] = value.andPredicates ?? value.orPredicates;
      return {
        kind: value.type === 'claimPredicateAnd' ? 'and' : 'or',
        left: fromXdr(left),
        right: fromXdr(right),
      };
    }
    case 'claimPredicateNot':
      return { kind: 'not', inner: fromXdr(value.notPredicate) };
    case 'claimPredicateBeforeAbsoluteTime':
      return { kind: 'beforeAbsolute', time: BigInt(value.absBefore) };
    case 'claimPredicateBeforeRelativeTime':
      return { kind: 'beforeRelative', seconds: BigInt(value.relBefore) };
    default:
      throw new Error(`Unknown XDR predicate ${value.type}`);
  }
}
