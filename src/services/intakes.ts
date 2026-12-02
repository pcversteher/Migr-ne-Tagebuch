import { addIntake, deleteIntake, setIntakeEffect } from '@/db/repo';
import type { MedicationEffect, MedicationIntake } from '@/domain/types';
import { cancelEffectReminder, scheduleEffectReminder } from './reminders';

// Einnahmen speichern und dabei die Wirkungs-Erinnerung mitpflegen.

export async function logIntake(i: Omit<MedicationIntake, 'id'>, medName: string): Promise<number> {
  const id = await addIntake(i);
  if (!i.effect) await scheduleEffectReminder(id, medName, i.takenAt);
  return id;
}

export async function rateIntake(id: number, effect: MedicationEffect | null) {
  await setIntakeEffect(id, effect);
  if (effect) await cancelEffectReminder(id);
}

export async function removeIntake(id: number) {
  await deleteIntake(id);
  await cancelEffectReminder(id);
}
