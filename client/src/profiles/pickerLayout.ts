// Which picker layout a household gets. Most homes have one to three children: for them the
// cards are large and centred, in one row with "+" and the key. From four on, a fixed shelf
// keeps every card in its own place when another child is added. The single change at the
// fourth child is accepted; nothing else moves.
export const ROOMY_MAX = 3

export type PickerLayout = 'roomy' | 'shelf'

export function pickerLayout(count: number): PickerLayout {
  return count <= ROOMY_MAX ? 'roomy' : 'shelf'
}
