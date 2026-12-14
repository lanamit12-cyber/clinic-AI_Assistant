export const clinicWhatsAppNumber = "919225320536";

export function clinicWhatsAppLink(message = "Hello GlowCare, I would like to ask about an appointment with Dr Damle.") {
  return `https://wa.me/${clinicWhatsAppNumber}?text=${encodeURIComponent(message)}`;
}