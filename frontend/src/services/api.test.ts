import { AxiosError } from "axios";
import type { AxiosResponse, InternalAxiosRequestConfig } from "axios";
import { getErrorMessage } from "./api";

function httpError(status: number, data: unknown): AxiosError {
  const response = { status, data } as AxiosResponse;
  return new AxiosError("fail", "ERR_BAD_REQUEST", {} as InternalAxiosRequestConfig, null, response);
}

describe("getErrorMessage", () => {
  it("renvoie le detail texte de FastAPI", () => {
    expect(getErrorMessage(httpError(401, { detail: "Identifiants incorrects" }))).toBe("Identifiants incorrects");
  });
  it("assemble les erreurs de validation 422", () => {
    const err = httpError(422, { detail: [{ loc: ["body", "email"], msg: "valeur invalide" }] });
    expect(getErrorMessage(err)).toBe("email: valeur invalide");
  });
  it("gere un serveur injoignable", () => {
    const err = new AxiosError("Network Error", "ERR_NETWORK");
    expect(getErrorMessage(err)).toMatch(/Impossible de joindre le serveur/);
  });
  it("gere un delai depasse", () => {
    expect(getErrorMessage(new AxiosError("timeout", "ECONNABORTED"))).toMatch(/trop de temps/);
  });
  it("gere les erreurs inconnues", () => {
    expect(getErrorMessage(new Error("boom"))).toMatch(/inattendue/);
  });
});
