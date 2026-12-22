import { registerWorkflows } from "@lovable.dev/workflows-sdk";
import { whatsappDelivery } from "./whatsapp-delivery";
export default registerWorkflows({ workflows: [whatsappDelivery] });
