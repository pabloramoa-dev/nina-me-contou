import unittest
from unittest.mock import patch
from src import fila


class DuracaoFilaTest(unittest.TestCase):
    def test_lista_fora_do_limite_nao_fica_pronta(self):
        with patch.object(fila, "carregar_ep", return_value={"formato": "lista_3_sinais"}):
            for valor, esperado in [(14.99, False), (15.0, True), (59.9, True), (59.91, False), (68, False)]:
                with patch.object(fila, "duracao", return_value=valor):
                    self.assertEqual(fila.duracao_valida("ep123"), esperado)

    def test_falha_ffprobe_nao_libera_video(self):
        with patch.object(fila, "carregar_ep", return_value={}), patch.object(fila, "duracao", side_effect=OSError("ffprobe")):
            self.assertFalse(fila.duracao_valida("ep123"))


if __name__ == "__main__":
    unittest.main()
