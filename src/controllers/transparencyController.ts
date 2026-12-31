import { app, ipcMain } from 'electron';
import { t } from '../i18n/translate';
import { trayController } from './trayController';
import { IPC_CHANNELS } from "../constants";
import logger from "../utils/logger";
import { existsSync, writeFileSync, unlinkSync } from 'fs';
import Helpers from '../utils/Helpers';
    
export function setupWindowTransparency(transparencyFlagPath: string) {
    ipcMain.on(IPC_CHANNELS.SET_TRANSPARENCY, (_, enabled: boolean) => {
        if (enabled) {
            logger.info("Enabled window transparency");
            writeFileSync(transparencyFlagPath, "1");
        } else {
            logger.info("Disabled window transparency");
            try {
                unlinkSync(transparencyFlagPath);
            } catch {
                // File may not exist, ignore
            }
        }
        
        // Closing the window only hides the app, so "restart the app" by hand often changed nothing
        void Helpers.showAlert("info", t("Transparency setting changed"), t("It only changes after the app is restarted."), [t("Restart Now"), t("Later")]).then((answer) => {
            if (answer !== 0) return;
            app.relaunch();
            trayController.markQuitting();
            app.quit();
        });
    });
    
    ipcMain.handle(IPC_CHANNELS.GET_TRANSPARENCY_STATUS, () => {
        return existsSync(transparencyFlagPath);
    });
}