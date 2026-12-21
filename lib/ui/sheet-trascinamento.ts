// motion, con drag="y", mette `touch-action: pan-x` sull'elemento trascinabile.
// Il pannello dello Sheet è anche il contenitore che scorre: se il contenuto è
// più alto del pannello, il dito non riuscirebbe più a scorrerlo. Il
// trascinamento per chiudere resta quindi solo dove non c'è nulla da scorrere.
export function pannelloTrascinabile(touchStretto: boolean, altezzaContenuto: number, altezzaVisibile: number) {
  // 1px di tolleranza per gli arrotondamenti di scrollHeight.
  return touchStretto && altezzaContenuto - altezzaVisibile <= 1;
}
