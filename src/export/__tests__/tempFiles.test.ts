import { clearSharedFiles, KEEP_MS } from '../tempFiles';

const mockDeleted: string[] = [];
const mockNow = 1_000_000_000_000;
jest.mock('expo-file-system', () => {
  const now = 1_000_000_000_000;
  class File {
    name: string;
    modificationTime: number;
    constructor(n: string, time: number) {
      this.name = n;
      this.modificationTime = time;
    }
    delete() {
      mockDeleted.push(this.name);
    }
  }
  class Directory {
    name: string;
    items: unknown[];
    constructor(n: string, items: unknown[]) {
      this.name = n;
      this.items = items;
    }
    list() {
      return this.items;
    }
  }
  const old = now - 2 * 86400_000;
  const cache = new Directory('cache', [
    new File('migraene-tagebuch-alt.csv', old),
    new File('migraene-sicherung-neu.json', now - 1000),
    new File('fremd.txt', old),
    new Directory('Print', [new File('bericht.pdf', old)]),
    new Directory('http-cache', [new File('x', old)]),
  ]);
  return { File, Directory, Paths: { cache } };
});
beforeEach(() => void (mockDeleted.length = 0));

it('räumt beim Start nur ältere geteilte Dateien weg', () => {
  clearSharedFiles(KEEP_MS, mockNow);
  expect(mockDeleted).toEqual(['migraene-tagebuch-alt.csv', 'bericht.pdf']);
});

it('entfernt bei „Alle Daten löschen“ alle, aber keine fremden Dateien', () => {
  clearSharedFiles(0, mockNow);
  expect(mockDeleted).toEqual(['migraene-tagebuch-alt.csv', 'migraene-sicherung-neu.json', 'bericht.pdf']);
});
