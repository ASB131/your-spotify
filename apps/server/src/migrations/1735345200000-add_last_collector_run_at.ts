import { UserModel } from "../database/Models";
import { storeInUser } from "../database";
import { startMigration } from "../tools/migrations";

export async function up() {
  startMigration("add last collector run at");
  for await (const user of UserModel.find()) {
    await storeInUser("_id", user._id, {
      lastCollectorRunAt: user.lastTimestamp || Date.now(),
    });
  }
}

export async function down() {}