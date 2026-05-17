import { ipcMain } from 'electron'
import { IPC } from '@shared/ipc-channels'
import { scrapeFormFields } from '../services/scraper/scraper.service'

export function registerScraperIPC() {
  ipcMain.handle(IPC.SCRAPER_ANALYZE, async (_, url: string) => {
    return scrapeFormFields(url)
  })
}
